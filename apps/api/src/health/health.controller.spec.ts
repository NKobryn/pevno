import type { PrismaService } from '../prisma/prisma.service.js';
import type { RedisService } from '../redis/redis.service.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  const $queryRaw = vi.fn();
  const ping = vi.fn();
  const controller = new HealthController(
    { $queryRaw } as unknown as PrismaService,
    { client: { ping } } as unknown as RedisService,
  );

  beforeEach(() => {
    $queryRaw.mockResolvedValue([]);
    ping.mockResolvedValue('PONG');
  });

  it('is ok when both stores answer', async () => {
    await expect(controller.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
      redis: 'up',
    });
  });

  it('answers 503 and names the store that is down', async () => {
    ping.mockRejectedValue(new Error('connection refused'));

    await expect(controller.check()).rejects.toMatchObject({
      status: 503,
      response: { database: 'up', redis: 'down' },
    });
  });
});
