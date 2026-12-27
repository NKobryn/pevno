import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import type {
  ClientToServerEvents,
  LobbyPlayer,
  ServerToClientEvents,
} from '@pevno/contract';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './utils/create-test-app.js';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

describe('The lobby (e2e)', () => {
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
  const enter = async (): Promise<string> => {
    const { body } = await request(app.getHttpServer())
      .post('/api/auth/guest')
      .expect(201);
    users.push(body.user.id);
    return body.token;
  };
  const call = (method: 'get' | 'post', path: string, token: string) =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set('Authorization', `Bearer ${token}`);

  /** A new game with its host at the screen. */
  const host = async () => {
    const token = await enter();
    const quiz = await call('post', '/quizzes', token).send({ sample: true });
    const game = await call('post', '/games', token)
      .send({ quizId: quiz.body.id })
      .expect(201);
    const code: string = game.body.code;
    const { body } = await call('get', `/games/${code}/host`, token).expect(
      200,
    );
    const socket = connect();
    const opened = await socket.emitWithAck('host:open', {
      code,
      key: body.hostKey,
    });
    expect(opened).toMatchObject({ ok: true, players: [] });
    return { code, socket, token };
  };
  /** The next list for the host that looks as expected. */
  const list = (socket: Client, check: (players: LobbyPlayer[]) => boolean) =>
    new Promise<LobbyPlayer[]>((resolve) => {
      const listen = (players: LobbyPlayer[]) => {
        if (!check(players)) return;
        socket.off('lobby:players', listen);
        resolve(players);
      };
      socket.on('lobby:players', listen);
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

  it('shows the host who comes, sleeps, returns and leaves', async () => {
    const { code, socket } = await host();
    const phone = connect();
    let next = list(socket, (players) => players.length === 1);
    const joined = await phone.emitWithAck('player:join', {
      code,
      name: ' Оля ',
    });
    if (!joined.ok) throw new Error(joined.error);
    expect(await next).toMatchObject([{ name: 'Оля', isOnline: true }]);

    next = list(socket, ([player]) => !player.isOnline);
    phone.disconnect();
    expect(await next).toMatchObject([{ name: 'Оля' }]);

    next = list(socket, ([player]) => player.isOnline);
    const again = connect();
    const resume = { code, key: joined.key };
    expect(await again.emitWithAck('player:resume', resume)).toMatchObject({
      ok: true,
      name: 'Оля',
    });
    await next;

    next = list(socket, (players) => players.length === 0);
    await again.emitWithAck('player:leave');
    await next;
    expect(await again.emitWithAck('player:resume', resume)).toMatchObject({
      ok: false,
      error: 'no-player',
    });
  });

  it('gives a name to only one of those who ask at once', async () => {
    const { code } = await host();
    const results = await Promise.all(
      ['Ann', 'ann', 'ANN'].map((name) =>
        connect().emitWithAck('player:join', { code, name }),
      ),
    );
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
    expect(results.filter(({ ok }) => !ok)).toEqual([
      { ok: false, error: 'name-taken' },
      { ok: false, error: 'name-taken' },
    ]);
  });

  it('stops at a hundred players', async () => {
    const { code } = await host();
    const phone = connect();
    for (let i = 0; i < 100; i++) {
      await phone.emitWithAck('player:join', { code, name: `P${i}` });
    }
    expect(
      await phone.emitWithAck('player:join', { code, name: 'Late' }),
    ).toEqual({ ok: false, error: 'full' });
  });

  it('lets the host remove a player and close the game', async () => {
    const { code, socket } = await host();
    const [rude, kind] = [connect(), connect()];
    await kind.emitWithAck('player:join', { code, name: 'Kind' });
    const next = list(socket, (players) => players.length === 2);
    await rude.emitWithAck('player:join', { code, name: 'Rude' });
    const { id } = (await next).find(({ name }) => name === 'Rude')!;

    // A player cannot do what the host can.
    await kind.emitWithAck('host:remove', { id });
    await kind.emitWithAck('host:close');
    await request(app.getHttpServer()).get(`/api/games/${code}`).expect(200);

    const removed = new Promise<void>((done) =>
      rude.once('player:removed', done),
    );
    await socket.emitWithAck('host:remove', { id });
    await removed;

    const closed = new Promise<void>((done) => kind.once('game:closed', done));
    await socket.emitWithAck('host:close');
    await closed;
    await request(app.getHttpServer()).get(`/api/games/${code}`).expect(404);
  });

  it('keeps the host screen for the owner', async () => {
    const { code } = await host();
    const stranger = await enter();
    await call('get', `/games/${code}/host`, stranger).expect(404);
    const { body } = await request(app.getHttpServer()).get(
      `/api/games/${code}`,
    );
    expect(body).toEqual({ title: 'Здається, знаю' });
    const socket = connect();
    for (const key of ['', 'x']) {
      expect(await socket.emitWithAck('host:open', { code, key })).toEqual({
        ok: false,
        error: 'no-game',
      });
    }
  });

  it('does not start a quiz without a finished question', async () => {
    const token = await enter();
    const quiz = await call('post', '/quizzes', token).send({});
    await call('post', '/games', token)
      .send({ quizId: quiz.body.id })
      .expect(409);
  });

  it('survives nonsense from a client', async () => {
    const socket = connect();
    const send = (event: string, body: unknown): Promise<unknown> =>
      (socket as unknown as Socket).timeout(2_000).emitWithAck(event, body);
    expect(await send('player:join', null)).toMatchObject({ ok: false });
    expect(await send('player:resume', { code: 1 })).toMatchObject({
      ok: false,
    });
    expect(await send('host:open', 'x')).toMatchObject({ ok: false });
  });
});
