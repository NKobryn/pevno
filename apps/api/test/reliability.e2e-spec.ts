import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@pevno/contract';
import { LIMITS } from '@pevno/contract/quiz';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { gameKey } from '../src/games/games.service.js';
import { AWAY_MS } from '../src/games/presence.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RedisService } from '../src/redis/redis.service.js';
import { createTestApp } from './utils/create-test-app.js';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

/** What goes wrong in a real room full of phones. */
describe('Reliability (e2e)', { timeout: 20_000 }, () => {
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
  const signIn = async (seconds = 10) => {
    const server = request(app.getHttpServer());
    const { body: guest } = await server.post('/api/auth/guest');
    users.push(guest.user.id);
    const auth = { Authorization: `Bearer ${guest.token}` };
    const { body: quiz } = await server.post('/api/quizzes').set(auth).send({});
    const question = {
      options: ['a', 'b'],
      right: 1,
      seconds,
      explanation: '',
      imageId: null,
    };
    await server
      .put(`/api/quizzes/${quiz.id}`)
      .set(auth)
      .send({
        version: 1,
        title: 'Test',
        questions: ['one', 'two'].map((text) => ({ text, ...question })),
      })
      .expect(200);
    return {
      get: (path: string) => server.get(`/api${path}`).set(auth),
      demo: () => server.post('/api/games/demo').set(auth),
      start: () =>
        server.post('/api/games').set(auth).send({ quizId: quiz.id }),
    };
  };
  const host = async (seconds?: number) => {
    const user = await signIn(seconds);
    const { body: game } = await user.start().expect(201);
    const code: string = game.code;
    const { body } = await user.get(`/games/${code}/host`);
    const enter = { code, key: body.hostKey as string };
    const socket = connect();
    await socket.emitWithAck('host:open', enter);
    return { user, code, socket, enter };
  };
  const join = async (code: string, name: string) => {
    const socket = connect();
    const result = await socket.emitWithAck('player:join', { code, name });
    if (!result.ok) throw new Error(result.error);
    return { socket, ...result };
  };
  const once = <Event extends keyof ServerToClientEvents>(
    socket: Client,
    event: Event,
    check: (value: Parameters<ServerToClientEvents[Event]>[0]) => boolean,
  ) =>
    new Promise<void>((resolve) => {
      const listen = (value: Parameters<ServerToClientEvents[Event]>[0]) => {
        if (!check(value)) return;
        socket.off(event, listen as never);
        resolve();
      };
      socket.on(event, listen as never);
    });
  const reveal = (socket: Client) =>
    once(socket, 'player:state', (state) => state?.phase === 'reveal');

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

  it('tells players when the host disappears, but not on a reload', async () => {
    const { code, socket, enter } = await host();
    const { socket: phone, isHostHere } = await join(code, 'Ann');
    expect(isHostHere).toBe(true);
    const heard: boolean[] = [];
    phone.on('host:here', (isHere) => heard.push(isHere));

    socket.disconnect();
    const reloaded = connect();
    await reloaded.emitWithAck('host:open', enter);
    await new Promise((resolve) => setTimeout(resolve, AWAY_MS + 500));
    expect(heard).toEqual([true]);

    const gone = once(phone, 'host:here', (isHere) => !isHere);
    reloaded.disconnect();
    await gone;
    expect(await join(code, 'Bob')).toMatchObject({ isHostHere: false });

    const back = once(phone, 'host:here', (isHere) => isHere === true);
    await connect().emitWithAck('host:open', enter);
    await back;
  });

  it('does not wait for a player who has left, but forgives a blink', async () => {
    const { code, socket } = await host(60);
    const ann = await join(code, 'Ann');
    const bob = await join(code, 'Bob');
    const answer = { option: 1, stake: 'sure' } as const;
    await socket.emitWithAck('host:next', { phase: 'lobby', index: 0 });

    // Bob's phone loses the network when Ann answers. He is still in time.
    bob.socket.disconnect();
    await ann.socket.emitWithAck('player:answer', { index: 0, ...answer });
    const again = connect();
    const { key } = bob;
    const back = await again.emitWithAck('player:resume', { code, key });
    expect(back).toMatchObject({ state: { phase: 'question', index: 0 } });

    // Now he is gone for good, so the question ends without the timer.
    const revealed = reveal(ann.socket);
    again.disconnect();
    await revealed;
  });

  it('notices an answer sent while the phone introduces itself again', async () => {
    const games = await Promise.all(Array.from({ length: 12 }, () => host(60)));
    const play = async ({ code, socket }: (typeof games)[number]) => {
      const { socket: phone, key } = await join(code, 'Ann');
      const revealed = reveal(phone);
      await socket.emitWithAck('host:next', { phase: 'lobby', index: 0 });
      phone.emit(
        'player:answer',
        { index: 0, option: 1, stake: 'sure' },
        () => undefined,
      );
      for (let i = 0; i < 20; i++) {
        phone.emit('player:resume', { code, key }, () => undefined);
        await new Promise(setImmediate);
      }
      await revealed; // the timer would take a minute
    };
    await Promise.all(games.map(play));
  });

  it('ends the question when the last one returns with an answer', async () => {
    const { code, socket } = await host(60);
    const ann = await join(code, 'Ann');
    const bob = await join(code, 'Bob');
    await socket.emitWithAck('host:next', { phase: 'lobby', index: 0 });
    const answer = { index: 0, option: 1, stake: 'sure' } as const;
    await ann.socket.emitWithAck('player:answer', answer);
    ann.socket.disconnect();
    bob.socket.disconnect();
    // Both are gone for good, and only Ann has answered.
    await new Promise((resolve) => setTimeout(resolve, AWAY_MS + 500));
    const { key } = ann;
    const phone = connect();
    const revealed = reveal(phone);
    await phone.emitWithAck('player:resume', { code, key });
    await revealed; // the timer would take a minute
  });

  it('goes on after the server restarts in the middle of a question', async () => {
    const { code, socket } = await host();
    const ann = await join(code, 'Ann');
    await join(code, 'Bob');
    await socket.emitWithAck('host:next', { phase: 'lobby', index: 0 });
    const mine = { option: 1, stake: 'think' } as const;
    await ann.socket.emitWithAck('player:answer', { index: 0, ...mine });

    await app.close();
    app = await createTestApp();
    await app.get(RedisService).client.hSet(gameKey(code), {
      endsAt: Date.now() + 500, // not to wait for ten seconds
    });
    // Only a player returns: the question must end without the host too.
    const phone = connect();
    const { key } = ann;
    const revealed = reveal(phone);
    const back = await phone.emitWithAck('player:resume', { code, key });
    expect(back).toMatchObject({ state: { phase: 'question', mine } });
    await revealed;
  });

  it('shows the host the way back to a running game only', async () => {
    const { user, code, socket } = await host();
    const running = async () => (await user.get('/games/running')).body;
    expect(await running()).toEqual({ game: { code, title: 'Test' } });
    await socket.emitWithAck('host:close');
    expect(await running()).toEqual({ game: null });
  });

  it('lets nobody into a finished game', async () => {
    const { code } = await host();
    await app
      .get(RedisService)
      .client.hSet(gameKey(code), { phase: 'finished' });
    await expect(join(code, 'Late')).rejects.toThrow('no-game');
  });

  it('plays a demo with bots, led by the only player', async () => {
    const user = await signIn();
    const { body: demo } = await user.demo().expect(201);
    const code: string = demo.code;
    const { body } = await user.get(`/games/${code}`);
    expect(body).toMatchObject({ isDemo: true });

    const { socket } = await join(code, 'Ann');
    const revealed = reveal(socket);
    const started = Date.now();
    await socket.emitWithAck('player:next', { phase: 'lobby', index: 0 });
    const answer = { index: 0, option: 1, stake: 'sure' } as const;
    await socket.emitWithAck('player:answer', answer);
    await revealed;
    expect(Date.now() - started).toBeLessThan(10_000); // the timer is 20 s
  });

  it('does not let players lead an ordinary game', async () => {
    const { code } = await host();
    const { socket, key } = await join(code, 'Ann');
    await socket.emitWithAck('player:next', { phase: 'lobby', index: 0 });
    const back = await socket.emitWithAck('player:resume', { code, key });
    expect(back).toMatchObject({ state: { phase: 'lobby' } });
  });

  it('cuts off a flood of events and of games', async () => {
    const { user } = await host();
    const flood = connect();
    const closed = new Promise((resolve) => flood.on('disconnect', resolve));
    for (let i = 0; i < 200; i++) flood.emit('clock:read', () => undefined);
    expect(await closed).toBe('io server disconnect');

    const statuses: number[] = [];
    for (let i = 0; i < 30; i++) statuses.push((await user.start()).status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(29);
    expect(statuses.at(-1)).toBe(429);
  });

  it(`seats ${LIMITS.players} players and not one more`, async () => {
    const { code } = await host();
    const names = Array.from({ length: LIMITS.players + 5 }, (_, i) => `P${i}`);
    const results = await Promise.allSettled(
      names.map((name) => join(code, name)),
    );
    const seated = results.filter(({ status }) => status === 'fulfilled');
    expect(seated).toHaveLength(LIMITS.players);
  });
});
