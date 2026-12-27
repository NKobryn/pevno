import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@pevno/contract';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { createTestApp } from './utils/create-test-app.js';

// Needs PostgreSQL and Redis: `npm run services:up` from the repo root.
describe('The running API (e2e)', () => {
  let app: INestApplication;
  let socket: Socket<ServerToClientEvents, ClientToServerEvents>;

  beforeAll(async () => {
    app = await createTestApp();
    const { port } = app.getHttpServer().address() as AddressInfo;
    socket = io(`http://localhost:${port}`, { transports: ['websocket'] });
  });

  afterAll(async () => {
    socket.disconnect();
    await app.close();
  });

  it('reports that the database and Redis are up', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(body).toEqual({ status: 'ok', database: 'up', redis: 'up' });
  });

  it('tells its time over the WebSocket', async () => {
    const before = Date.now();
    const time = await socket.timeout(2_000).emitWithAck('clock:read');
    expect(time).toBeGreaterThanOrEqual(before);
    expect(time).toBeLessThanOrEqual(Date.now());
  });

  it('lets only the web app call it from a browser', async () => {
    const poll = (origin: string) =>
      request(app.getHttpServer())
        .get('/socket.io/?EIO=4&transport=polling')
        .set('origin', origin);
    const allowed = await poll('http://localhost:3200');
    const other = await poll('https://example.com');
    const header = 'access-control-allow-origin';
    expect(allowed.headers[header]).toBe('http://localhost:3200');
    expect(other.headers[header]).not.toBe('https://example.com');
  });
});
