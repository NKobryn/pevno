import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { QuizzesModule } from '../quizzes/quizzes.module.js';
import { ResultsModule } from '../results/results.module.js';
import { GamesController } from './games.controller.js';
import { GamesGateway } from './games.gateway.js';
import { GamesService } from './games.service.js';
import { PlayGateway } from './play.gateway.js';
import { PlayService } from './play.service.js';
import { Presence } from './presence.js';

@Module({
  imports: [AuthModule, QuizzesModule, ResultsModule],
  controllers: [GamesController],
  providers: [GamesService, GamesGateway, PlayService, PlayGateway, Presence],
})
export class GamesModule {}
