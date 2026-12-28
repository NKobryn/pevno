import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Post,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import type { UserView } from '../auth/auth.service.js';
import { CurrentUser, SessionGuard } from '../auth/session.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { imageType } from './image-type.js';

/** Pictures live in the database, so guests get less room. */
const MAX_IMAGES = { guest: 30, account: 200 };

@Controller('images')
export class ImagesController {
  constructor(private readonly prisma: PrismaService) {}

  /** The body is the file itself; its size is limited in app.setup.ts. */
  @Post()
  @UseGuards(SessionGuard)
  async upload(
    @CurrentUser() { id: ownerId, isGuest }: UserView,
    @Body() body: unknown,
  ) {
    // The declared type can lie, the first bytes cannot.
    const type = body instanceof Uint8Array ? imageType(body) : null;
    if (!type) throw new BadRequestException('Send a JPEG, PNG or WebP');
    if (
      (await this.prisma.image.count({ where: { ownerId } })) >=
      MAX_IMAGES[isGuest ? 'guest' : 'account']
    )
      throw new ConflictException('Too many images');
    return this.prisma.image.create({
      data: { ownerId, type, data: new Uint8Array(body as Uint8Array) },
      select: { id: true },
    });
  }

  /** Open to everyone who knows the id: players have no account. */
  @Get(':id')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  @Header('X-Content-Type-Options', 'nosniff')
  async get(@Param('id', { schema: z.uuid() }) id: string) {
    const image = await this.prisma.image.findUnique({ where: { id } });
    if (!image) throw new NotFoundException();
    return new StreamableFile(image.data, { type: image.type });
  }
}
