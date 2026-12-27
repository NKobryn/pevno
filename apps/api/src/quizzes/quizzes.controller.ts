import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { UserView } from '../auth/auth.service.js';
import { CurrentUser, SessionGuard } from '../auth/session.guard.js';
import {
  createBody,
  type CreateBody,
  idParam,
  saveBody,
  type SaveBody,
} from './quizzes.schemas.js';
import { QuizzesService } from './quizzes.service.js';

@Controller('quizzes')
@UseGuards(SessionGuard)
export class QuizzesController {
  constructor(private readonly quizzes: QuizzesService) {}

  @Get()
  list(@CurrentUser() user: UserView) {
    return this.quizzes.list(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: UserView,
    @Body({ schema: createBody }) { sample }: CreateBody,
  ) {
    return this.quizzes.create(user.id, sample);
  }

  @Get(':id')
  get(
    @CurrentUser() user: UserView,
    @Param('id', { schema: idParam }) id: string,
  ) {
    return this.quizzes.get(user.id, id);
  }

  @Put(':id')
  save(
    @CurrentUser() user: UserView,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: saveBody }) body: SaveBody,
  ) {
    return this.quizzes.save(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: UserView,
    @Param('id', { schema: idParam }) id: string,
  ) {
    return this.quizzes.remove(user.id, id);
  }
}
