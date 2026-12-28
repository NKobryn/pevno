import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { setUpApp } from '../../src/app.setup.js';
import { RedisService } from '../../src/redis/redis.service.js';

/** Boots the real application: real database, Redis and WebSocket. */
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  setUpApp(app);
  // Port 0 is any free one, so the tests can run next to `npm run dev`.
  await app.listen(0);
  // Running the tests many times must not use up the guests of this hour.
  await app.get(RedisService).client.del('guests');
  return app;
}
