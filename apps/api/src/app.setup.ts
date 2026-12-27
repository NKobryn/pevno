import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './config/env.js';
import { SocketAdapter } from './live/socket.adapter.js';

/** What the running API and the e2e tests must have in common. */
export function setUpApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const origin = config.get('CORS_ORIGIN', { infer: true });

  app.setGlobalPrefix('api');
  app.enableCors({ origin });
  app.useWebSocketAdapter(new SocketAdapter(app, origin));
}
