import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LIMITS, problemsOf, type Question } from '@pevno/contract/quiz';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SaveBody } from './quizzes.schemas.js';
import { SAMPLE } from './sample.js';

const DAY_MS = 24 * 3_600_000;

const questions = {
  select: {
    id: true,
    text: true,
    options: true,
    right: true,
    seconds: true,
    explanation: true,
    imageId: true,
  },
  orderBy: { position: 'asc' },
} satisfies Prisma.Quiz$questionsArgs;

const inOrder = (list: Question[]) =>
  list.map((question, position) => ({ ...question, position }));

/** Other people's quizzes look the same as missing ones: 404. */
@Injectable()
export class QuizzesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(ownerId: string) {
    const quizzes = await this.prisma.quiz.findMany({
      where: { ownerId },
      select: { id: true, title: true, updatedAt: true, questions },
      orderBy: { updatedAt: 'desc' },
    });
    return quizzes.map(({ questions, ...quiz }) => ({
      ...quiz,
      questionCount: questions.length,
      unfinished: questions.filter((item) => problemsOf(item).length > 0)
        .length,
    }));
  }

  async create(ownerId: string, isSample: boolean): Promise<{ id: string }> {
    if (
      (await this.prisma.quiz.count({ where: { ownerId } })) >= LIMITS.quizzes
    )
      throw new ConflictException('Too many quizzes');
    return this.prisma.quiz.create({
      data: {
        ownerId,
        ...(isSample && {
          title: SAMPLE.title,
          questions: { create: inOrder(SAMPLE.questions) },
        }),
      },
      select: { id: true },
    });
  }

  async get(ownerId: string, id: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id, ownerId },
      select: { id: true, title: true, version: true, questions },
    });
    if (!quiz) throw new NotFoundException();
    return quiz;
  }

  /** Replaces the quiz with what is on the author's screen. */
  async save(
    ownerId: string,
    id: string,
    { version, title, questions }: SaveBody,
  ): Promise<{ version: number }> {
    await this.checkImages(ownerId, questions);

    await this.prisma.$transaction(async (tx) => {
      // Checks the version and takes the row in one step, so of two saves at
      // once only the first one wins.
      const { count } = await tx.quiz.updateMany({
        where: { id, ownerId, version },
        data: { title, version: { increment: 1 } },
      });
      if (count === 0) {
        const exists = await tx.quiz.count({ where: { id, ownerId } });
        throw exists
          ? new ConflictException('The quiz was changed elsewhere')
          : new NotFoundException();
      }
      await tx.question.deleteMany({ where: { quizId: id } });
      await tx.question.createMany({
        data: inOrder(questions).map((item) => ({ ...item, quizId: id })),
      });
    });
    await this.dropUnusedImages(ownerId);
    return { version: version + 1 };
  }

  async remove(ownerId: string, id: string): Promise<void> {
    const { count } = await this.prisma.quiz.deleteMany({
      where: { id, ownerId },
    });
    if (count === 0) throw new NotFoundException();
    await this.dropUnusedImages(ownerId);
  }

  private async checkImages(ownerId: string, questions: Question[]) {
    const ids = [...new Set(questions.flatMap((item) => item.imageId ?? []))];
    const own = await this.prisma.image.count({
      where: { ownerId, id: { in: ids } },
    });
    if (own < ids.length) throw new BadRequestException('Unknown image');
  }

  /** Waits a day: a removed question can still be brought back. */
  private async dropUnusedImages(ownerId: string) {
    await this.prisma.image.deleteMany({
      where: {
        ownerId,
        questions: { none: {} },
        createdAt: { lt: new Date(Date.now() - DAY_MS) },
      },
    });
  }
}
