import { createHash, randomBytes } from 'node:crypto';
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import type { ExternalUser } from './oauth.service.js';

const SESSION_MS = 30 * 24 * 3_600_000;

/**
 * For the whole site: all requests come from the web server, so they cannot be
 * told apart by address. A script must not fill the database with guests.
 */
const GUESTS_PER_HOUR = 300;

const userSelect = {
  id: true,
  name: true,
  _count: { select: { identities: true } },
} satisfies Prisma.UserSelect;

export interface UserView {
  id: string;
  name: string;
  isGuest: boolean;
}

export interface SignedIn {
  token: string;
  expiresAt: Date;
  user: UserView;
}

const toView = ({
  _count,
  ...user
}: Prisma.UserGetPayload<{ select: typeof userSelect }>): UserView => ({
  ...user,
  isGuest: _count.identities === 0,
});

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** An account without sign-in: enough to try the editor at once. */
  async enterAsGuest(): Promise<SignedIn> {
    const [guests] = await this.redis.client
      .multi()
      .incr('guests')
      .expire('guests', 3_600, 'NX')
      .execTyped();
    if (guests > GUESTS_PER_HOUR) {
      throw new HttpException('Too many guests', HttpStatus.TOO_MANY_REQUESTS);
    }
    // Nobody can open a guest account whose session is over.
    await this.prisma.user.deleteMany({
      where: {
        identities: { none: {} },
        sessions: { none: { expiresAt: { gt: new Date() } } },
        // A new guest exists for a moment before its session does.
        createdAt: { lt: new Date(Date.now() - 60_000) },
      },
    });
    const { id } = await this.prisma.user.create({ data: { name: 'Гість' } });
    return this.startSession(id);
  }

  /**
   * Signs in a person whom a service has confirmed. If they started as a
   * guest, everything they made comes with them.
   */
  async enterWith(
    { provider, providerId, email, name }: ExternalUser,
    guestToken?: string,
  ): Promise<SignedIn> {
    const visitor = guestToken ? await this.findUser(guestToken) : null;
    const guestId = visitor?.isGuest ? visitor.id : null;

    try {
      const userId = await this.prisma.$transaction(async (tx) => {
        const identity = await tx.identity.findUnique({
          where: { provider_providerId: { provider, providerId } },
        });
        if (identity) return identity.userId;

        // Both services confirm emails and there are no passwords here, so
        // the same email is the same person.
        const known = email
          ? await tx.user.findUnique({ where: { email } })
          : null;
        const identities = { create: { provider, providerId } };
        const data = { name, email, identities };
        const user = known
          ? await tx.user.update({
              where: { id: known.id },
              data: { identities },
            })
          : guestId
            ? await tx.user.update({ where: { id: guestId }, data })
            : await tx.user.create({ data });
        return user.id;
      });

      if (guestId && guestId !== userId) {
        const move = { where: { ownerId: guestId }, data: { ownerId: userId } };
        await this.prisma.$transaction([
          this.prisma.quiz.updateMany(move),
          this.prisma.image.updateMany(move),
          this.prisma.gameResult.updateMany(move),
          this.prisma.user.delete({ where: { id: guestId } }),
        ]);
      }
      return await this.startSession(userId);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        // Two sign-ins at once, or a second account of the same service.
        throw new ConflictException('Could not connect this account');
      }
      throw error;
    }
  }

  async findUser(token: string): Promise<UserView | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
      select: { user: { select: userSelect } },
    });
    return session && toView(session.user);
  }

  async logout(token: string): Promise<void> {
    await this.prisma.session.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
  }

  private async startSession(userId: string): Promise<SignedIn> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_MS);
    const [, session] = await this.prisma.$transaction([
      this.prisma.session.deleteMany({
        where: { userId, expiresAt: { lte: new Date() } },
      }),
      this.prisma.session.create({
        data: { tokenHash: hashToken(token), userId, expiresAt },
        select: { user: { select: userSelect } },
      }),
    ]);
    return { token, expiresAt, user: toView(session.user) };
  }
}
