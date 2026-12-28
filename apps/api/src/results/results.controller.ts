import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import type { UserView } from '../auth/auth.service.js';
import { CurrentUser, SessionGuard } from '../auth/session.guard.js';
import { ResultsService } from './results.service.js';

const idParam = { schema: z.uuid() };

@Controller('results')
@UseGuards(SessionGuard)
export class ResultsController {
  constructor(private readonly results: ResultsService) {}

  @Get()
  list(@CurrentUser() user: UserView) {
    return this.results.list(user.id);
  }

  @Get(':id')
  get(@CurrentUser() user: UserView, @Param('id', idParam) id: string) {
    return this.results.get(user.id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentUser() user: UserView, @Param('id', idParam) id: string) {
    return this.results.delete(user.id, id);
  }
}
