import { Injectable, NotFoundException } from '@nestjs/common';
import type { GameReport } from '@pevno/contract';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The oldest results give place to new ones. */
const MAX_RESULTS = 50;

const summary = {
  id: true,
  title: true,
  playerCount: true,
  finishedAt: true,
} satisfies Prisma.GameResultSelect;

/** Finished games. Other people's look the same as missing ones: 404. */
@Injectable()
export class ResultsService {
  constructor(private readonly prisma: PrismaService) {}

  async save(ownerId: string, title: string, report: GameReport) {
    await this.prisma.gameResult.create({
      data: {
        ownerId,
        title,
        playerCount: report.standings.length,
        report: report as unknown as Prisma.InputJsonObject,
      },
    });
    const old = await this.prisma.gameResult.findMany({
      where: { ownerId },
      orderBy: { finishedAt: 'desc' },
      skip: MAX_RESULTS,
      select: { id: true },
    });
    if (old.length > 0) {
      await this.prisma.gameResult.deleteMany({
        where: { id: { in: old.map(({ id }) => id) } },
      });
    }
  }

  list(ownerId: string) {
    return this.prisma.gameResult.findMany({
      where: { ownerId },
      orderBy: { finishedAt: 'desc' },
      select: summary,
    });
  }

  async get(ownerId: string, id: string) {
    const result = await this.prisma.gameResult.findUnique({
      where: { id, ownerId },
      select: { ...summary, report: true },
    });
    if (!result) throw new NotFoundException();
    return result;
  }

  async delete(ownerId: string, id: string): Promise<void> {
    const { count } = await this.prisma.gameResult.deleteMany({
      where: { id, ownerId },
    });
    if (count === 0) throw new NotFoundException();
  }
}
