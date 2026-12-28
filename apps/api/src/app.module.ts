import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv } from './config/env.js';
import { GamesModule } from './games/games.module.js';
import { HealthModule } from './health/health.module.js';
import { ImagesModule } from './images/images.module.js';
import { LiveModule } from './live/live.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { QuizzesModule } from './quizzes/quizzes.module.js';
import { ResultsModule } from './results/results.module.js';
import { RedisModule } from './redis/redis.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // .env lives in the repo root; the API is usually started from apps/api
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    PrismaModule,
    RedisModule,
    HealthModule,
    AuthModule,
    QuizzesModule,
    ImagesModule,
    GamesModule,
    ResultsModule,
    LiveModule,
  ],
  providers: [
    // Validates every @Body/@Query/@Param that declares a zod `schema`.
    // Registered here (not in main.ts) so e2e tests get it too.
    { provide: APP_PIPE, useValue: new StandardSchemaValidationPipe() },
  ],
})
export class AppModule {}
