import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import type { Env } from '../config/env.js';

/** The state of the games being played now. Finished ones go to PostgreSQL. */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  readonly client;

  constructor(config: ConfigService<Env, true>) {
    this.client = createClient({
      url: config.get('REDIS_URL', { infer: true }),
      // While Redis is away, fail at once instead of piling up commands.
      disableOfflineQueue: true,
    });
    // Without a listener a lost connection would crash the process; the client
    // reconnects by itself.
    this.client.on('error', (error: unknown) =>
      this.logger.error(`Redis: ${String(error)}`),
    );
  }

  async onModuleInit() {
    await this.client.connect();
  }

  onModuleDestroy() {
    this.client.destroy();
  }
}
