import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import type {
  Answer,
  ClientToServerEvents,
  HostState,
  Phase,
  PlayerState,
  ServerToClientEvents,
} from '@pevno/contract';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { gameKey } from '../src/games/games.service.js';
import { isRightAnswer, pointsFor, rank } from '../src/games/scoring.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RedisService } from '../src/redis/redis.service.js';
import { createTestApp } from './utils/create-test-app.js';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type Of<State, P extends Phase> = Extract<State, { phase: P }>;

const question = (text: string, right: number) => ({
  text,
  options: ['a', 'b', 'c'],
  right,
  seconds: 10,
  explanation: `why ${text}`,
  imageId: null,
});

// Points are compared with scoring.ts itself, whose rules have their own tests.
describe('The game (e2e)', () => {
  let app: INestApplication;
  const users: string[] = [];
  const sockets: Client[] = [];

  const connect = (): Client => {
    const { port } = app.getHttpServer().address() as AddressInfo;
    const socket: Client = io(`http://localhost:${port}`, {
      transports: ['websocket'],
      forceNew: true,
    });
    sockets.push(socket);
    return socket;
  };

  const host = async () => {
    const server = request(app.getHttpServer());
    const { body: guest } = await server.post('/api/auth/guest');
    users.push(guest.user.id);
    const auth = { Authorization: `Bearer ${guest.token}` };
    const { body: quiz } = await server.post('/api/quizzes').set(auth).send({});
    await server
      .put(`/api/quizzes/${quiz.id}`)
      .set(auth)
      .send({
        version: 1,
        title: 'Test',
        questions: [question('one', 1), question('two', 2)],
      })
      .expect(200);
    const { body: game } = await server
      .post('/api/games')
      .set(auth)
      .send({ quizId: quiz.id })
      .expect(201);
    const code: string = game.code;
    const { body } = await server.get(`/api/games/${code}/host`).set(auth);
    const socket = connect();
    const enter = { code, key: body.hostKey as string };
    await socket.emitWithAck('host:open', enter);
    const get = (path: string) => server.get(`/api${path}`).set(auth);
    return { code, socket, enter, get };
  };
  const join = async (code: string, name: string) => {
    const socket = connect();
    const result = await socket.emitWithAck('player:join', { code, name });
    if (!result.ok) throw new Error(result.error);
    return { socket, key: result.key, state: result.state };
  };

  const hostSees = <P extends Phase>(socket: Client, phase: P) =>
    new Promise<Of<HostState, P>>((resolve) => {
      const listen = (state: HostState) => {
        if (state.phase !== phase) return;
        socket.off('host:state', listen);
        resolve(state as Of<HostState, P>);
      };
      socket.on('host:state', listen);
    });
  const playerSees = <P extends Phase>(socket: Client, phase: P) =>
    new Promise<Of<PlayerState, P>>((resolve) => {
      const listen = (state: PlayerState) => {
        if (state.phase !== phase) return;
        socket.off('player:state', listen);
        resolve(state as Of<PlayerState, P>);
      };
      socket.on('player:state', listen);
    });

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterEach(() => {
    sockets.splice(0).forEach((socket) => socket.disconnect());
  });
  afterAll(async () => {
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { id: { in: users } } });
    await app.close();
  });

  it('goes from the lobby to the final table', async () => {
    const { code, socket, get } = await host();
    const [ann, bob] = [await join(code, 'Ann'), await join(code, 'Bob')];
    expect(ann.state).toEqual({ phase: 'lobby' });

    const asked = playerSees(ann.socket, 'question');
    const started = Date.now();
    await socket.emitWithAck('host:next', { phase: 'lobby', index: 0 });
    const running = await asked;
    expect(running).toMatchObject({
      index: 0,
      total: 2,
      question: { text: 'one' },
      mine: null,
    });
    expect(running.endsAt - started).toBeGreaterThan(9_000);
    // The secret must not reach a phone before the time is up.
    expect(JSON.stringify(running)).not.toMatch(/right|why one/);

    // Nobody waits for the timer once everyone has answered.
    const revealed = hostSees(socket, 'reveal');
    const annSees = playerSees(ann.socket, 'reveal');
    const annSays: Answer = { option: 1, stake: 'sure' };
    const bobSays: Answer = { option: 0, stake: 'think' };
    await ann.socket.emitWithAck('player:answer', { index: 0, ...annSays });
    await bob.socket.emitWithAck('player:answer', { index: 0, ...bobSays });

    const points = [annSays, bobSays].map(({ option, stake }) =>
      pointsFor(stake, isRightAnswer({ right: 1 }, option)),
    );
    const reveal = await revealed;
    expect(reveal).toMatchObject({ right: 1, explanation: 'why one' });
    expect(reveal.votes).toEqual([
      { guess: 0, think: 1, sure: 0 },
      { guess: 0, think: 0, sure: 1 },
      { guess: 0, think: 0, sure: 0 },
    ]);
    const table = rank([
      { name: 'Ann', points: points[0] },
      { name: 'Bob', points: points[1] },
    ]);
    const byName = <T extends { name: string }>(list: T[]) =>
      list.toSorted((a, b) => a.name.localeCompare(b.name));
    expect(byName(reveal.standings)).toMatchObject(byName(table));
    expect(await annSees).toMatchObject({
      mine: annSays,
      gained: points[0],
      score: { points: points[0], players: 2 },
    });

    const second = hostSees(socket, 'question');
    await socket.emitWithAck('host:next', { phase: 'reveal', index: 0 });
    expect(await second).toMatchObject({ index: 1, answered: 0 });
    // The host may end a question early. Silence costs nothing.
    const silent = playerSees(ann.socket, 'reveal');
    await socket.emitWithAck('host:next', { phase: 'question', index: 1 });
    expect(await silent).toMatchObject({ mine: null, gained: 0 });

    const final = playerSees(bob.socket, 'finished');
    await socket.emitWithAck('host:next', { phase: 'reveal', index: 1 });
    const { score, review } = await final;
    expect(score).toMatchObject({ points: points[1], players: 2 });
    expect(review).toMatchObject([
      { right: 'b', mine: { option: 'a', outcome: 'illusion' } },
      { right: 'c', mine: null },
    ]);

    // The host finds the game later, a stranger does not.
    const results = (await get('/results')).body;
    expect(results).toMatchObject([{ title: 'Test', playerCount: 2 }]);
    const path = `/results/${results[0].id}`;
    expect((await get(path)).body.report.questions).toMatchObject([
      { outcomes: { known: 1, illusion: 1 }, silent: 0 },
      { silent: 2 },
    ]);
    const stranger = await host();
    expect((await stranger.get(path)).status).toBe(404);

    // Closing a finished game leaves the map on the phones.
    await socket.emitWithAck('host:close');
    const { key } = bob;
    const again = await connect().emitWithAck('player:resume', { code, key });
    expect(again).toMatchObject({ ok: true, state: { phase: 'finished' } });
  });

  it('takes one answer, in time, to a question that exists', async () => {
    const { code, socket } = await host();
    const [ann] = [await join(code, 'Ann'), await join(code, 'Bob')];
    const answer = (index: number, option: number) =>
      ann.socket.emitWithAck('player:answer', {
        index,
        option,
        stake: 'sure',
      });
    const late = { ok: false, error: 'too-late' };
    expect(await answer(0, 0)).toEqual(late); // still in the lobby
    await socket.emitWithAck('host:next', { phase: 'lobby', index: 0 });
    expect(await answer(0, 9)).toEqual(late);
    expect(await answer(1, 0)).toEqual(late);

    const both = await Promise.all([answer(0, 0), answer(0, 1)]);
    // Only the first one counts, and a repeated request is told which it was.
    expect(both[0]).toMatchObject({ ok: true, mine: { stake: 'sure' } });
    expect(both[1]).toEqual(both[0]);

    await socket.emitWithAck('host:next', { phase: 'question', index: 0 });
    expect(await answer(0, 1)).toEqual(late);
  });

  it('does not skip a question on a double click', async () => {
    const { code, socket } = await host();
    await join(code, 'Ann');
    const click = () =>
      socket.emitWithAck('host:next', { phase: 'lobby', index: 0 });
    await Promise.all([click(), click(), click()]);
    const phone = await join(code, 'Late');
    expect(phone.state).toMatchObject({ phase: 'question', index: 0 });
  });

  it('lets only the host move the game', async () => {
    const { code } = await host();
    const { socket, key } = await join(code, 'Ann');
    await socket.emitWithAck('host:next', { phase: 'lobby', index: 0 });
    const again = await connect().emitWithAck('player:resume', { code, key });
    expect(again).toMatchObject({ state: { phase: 'lobby' } });
  });

  it('ends a question whose timer was lost with a restart', async () => {
    const { code, socket, enter } = await host();
    const { socket: phone } = await join(code, 'Ann');
    // The state a restarted server finds: a question running, nobody counting.
    await app.get(RedisService).client.hSet(gameKey(code), {
      phase: 'question',
      index: 0,
      endsAt: Date.now() - 1_000,
    });
    const revealed = playerSees(phone, 'reveal');
    await socket.emitWithAck('host:open', enter);
    expect((await revealed).index).toBe(0);
  });
});
