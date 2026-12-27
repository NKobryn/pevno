import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setUpApp } from './app.setup.js';
import type { Env } from './config/env.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
const config = app.get<ConfigService<Env, true>>(ConfigService);

setUpApp(app);
app.enableShutdownHooks();

const port =
  config.get('PORT', { infer: true }) ??
  config.get('API_PORT', { infer: true });
await app.listen(port);
Logger.log(`API is listening on port ${port}, prefix /api`, 'Bootstrap');
