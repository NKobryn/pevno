import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { UserView } from '../auth/auth.service.js';
import { CurrentUser, SessionGuard } from '../auth/session.guard.js';
import { GamesService } from './games.service.js';

export const codeSchema = z.string().regex(/^\d{6}$/);
const createBody = z.object({ quizId: z.uuid() });

@Controller('games')
export class GamesController {
  constructor(private readonly games: GamesService) {}

  @Post()
  @UseGuards(SessionGuard)
  create(
    @CurrentUser() user: UserView,
    @Body({ schema: createBody }) { quizId }: z.infer<typeof createBody>,
  ) {
    return this.games.create(user.id, quizId);
  }

  @Post('demo')
  @UseGuards(SessionGuard)
  createDemo(@CurrentUser() user: UserView) {
    return this.games.createDemo(user.id);
  }

  @Get('running')
  @UseGuards(SessionGuard)
  async getRunning(@CurrentUser() user: UserView) {
    return { game: await this.games.getRunning(user.id) };
  }

  @Get(':code')
  get(@Param('code', { schema: codeSchema }) code: string) {
    return this.games.getPublic(code);
  }

  @Get(':code/host')
  @UseGuards(SessionGuard)
  getForHost(
    @CurrentUser() user: UserView,
    @Param('code', { schema: codeSchema }) code: string,
  ) {
    return this.games.getForHost(user.id, code);
  }
}
