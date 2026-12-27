import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** For the hosting: 200 only while a game can really be played. */
  @Get()
  async check() {
    const [database, redis] = await Promise.all([
      isUp(() => this.prisma.$queryRaw`SELECT 1`),
      isUp(() => this.redis.client.ping()),
    ]);
    if (database !== 'up' || redis !== 'up') {
      throw new ServiceUnavailableException({
        status: 'error',
        database,
        redis,
      });
    }
    return { status: 'ok', database, redis };
  }
}

async function isUp(ask: () => PromiseLike<unknown>): Promise<'up' | 'down'> {
  try {
    await ask();
    return 'up';
  } catch {
    return 'down';
  }
}
