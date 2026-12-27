import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { setUpApp } from '../../src/app.setup.js';

/** Boots the real application: real database, Redis and WebSocket. */
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  setUpApp(app);
  // Port 0 is any free one, so the tests can run next to `npm run dev`.
  await app.listen(0);
  return app;
}
