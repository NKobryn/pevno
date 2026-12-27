import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Env } from './config/env.js';
import { SocketAdapter } from './live/socket.adapter.js';

/** What the running API and the e2e tests must have in common. */
export function setUpApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const origin = config.get('CORS_ORIGIN', { infer: true });

  app.setGlobalPrefix('api');
  // Fifty full questions in Ukrainian are bigger than the default 100 KB.
  app.useBodyParser('json', { limit: '300kb' });
  app.useBodyParser('raw', { type: 'image/*', limit: '1mb' });
  app.enableCors({ origin });
  app.useWebSocketAdapter(new SocketAdapter(app, origin));
}
