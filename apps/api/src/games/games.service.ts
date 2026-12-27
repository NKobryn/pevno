import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JoinFailure, Result } from '@pevno/contract';
import { LIMITS, problemsOf } from '@pevno/contract/quiz';
import { QuizzesService } from '../quizzes/quizzes.service.js';
import { RedisService } from '../redis/redis.service.js';

/** Nobody has to clean up: an abandoned game disappears by itself. */
export const LIFETIME_S = 6 * 3_600;

export const gameKey = (code: string) => `game:${code}`;
const playersKey = (code: string) => `game:${code}:players`;
const namesKey = (code: string) => `game:${code}:names`;
export const answersKey = (code: string) => `game:${code}:answers`;

interface StoredPlayer {
  name: string;
  secret: string;
}

export interface Player {
  id: string;
  name: string;
}

const newSecret = () => randomBytes(24).toString('base64url');

function isSame(a: string, b: string): boolean {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Without invisible characters and extra spaces, or null if nothing is left. */
export function cleanName(name: string): string | null {
  const clean = name
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .replace(/\p{C}/gu, '')
    .trim();
  return clean && clean.length <= LIMITS.playerName ? clean : null;
}

/**
 * Games that are going on now. They live in Redis:
 * - `game:<code>`: the quiz as it was at the start, the host's key and whose
 *   turn it is;
 * - `game:<code>:players`: id → name and secret;
 * - `game:<code>:names`: name in lower case → id, which keeps names unique;
 * - `game:<code>:answers`: question and player → answer.
 */
@Injectable()
export class GamesService {
  constructor(
    private readonly redis: RedisService,
    private readonly quizzes: QuizzesService,
  ) {}

  /** Copies the quiz, so editing it does not change a game being played. */
  async create(ownerId: string, quizId: string): Promise<{ code: string }> {
    const quiz = await this.quizzes.get(ownerId, quizId);
    const questions = quiz.questions.filter(
      (question) => problemsOf(question).length === 0,
    );
    if (questions.length === 0) {
      throw new ConflictException('No question is ready to be played');
    }

    for (let attempt = 0; attempt < 10; attempt++) {
      const code = String(randomInt(100_000, 1_000_000));
      const key = gameKey(code);
      // Takes the code only if nobody plays with it now.
      const [isFree] = await this.redis.client
        .multi()
        .hSetNX(key, 'ownerId', ownerId)
        .expire(key, LIFETIME_S, 'NX')
        .execTyped();
      if (!isFree) continue;
      await this.redis.client.hSet(key, {
        title: quiz.title,
        hostKey: newSecret(),
        questions: JSON.stringify(questions),
        phase: 'lobby',
        index: 0,
        endsAt: 0,
      });
      return { code };
    }
    throw new ConflictException('No free code, try again');
  }

  /** What anyone who knows the code may see. */
  async getPublic(code: string): Promise<{ title: string }> {
    const title = await this.redis.client.hGet(gameKey(code), 'title');
    if (title === null) throw new NotFoundException();
    return { title };
  }

  async getForHost(ownerId: string, code: string) {
    const game = await this.redis.client.hGetAll(gameKey(code));
    if (!game.hostKey || game.ownerId !== ownerId) {
      throw new NotFoundException();
    }
    return {
      title: game.title,
      hostKey: game.hostKey,
      questionCount: (JSON.parse(game.questions) as unknown[]).length,
    };
  }

  async isHost(code: string, key: string): Promise<boolean> {
    const hostKey = await this.redis.client.hGet(gameKey(code), 'hostKey');
    return hostKey !== null && isSame(hostKey, key);
  }

  async join(
    code: string,
    rawName: string,
  ): Promise<Result<{ player: Player; key: string }, JoinFailure>> {
    const name = cleanName(rawName);
    if (!name) return { ok: false, error: 'bad-name' };
    const { client } = this.redis;
    if (!(await client.exists(gameKey(code)))) {
      return { ok: false, error: 'no-game' };
    }

    const id = randomBytes(9).toString('base64url');
    const nameKey = name.toLowerCase();
    // One step in Redis: of two equal names at once only the first gets in.
    if (!(await client.hSetNX(namesKey(code), nameKey, id))) {
      return { ok: false, error: 'name-taken' };
    }
    if ((await client.hLen(namesKey(code))) > LIMITS.players) {
      await client.hDel(namesKey(code), nameKey);
      return { ok: false, error: 'full' };
    }
    const secret = newSecret();
    const player: StoredPlayer = { name, secret };
    await client
      .multi()
      .hSet(playersKey(code), id, JSON.stringify(player))
      .expire(playersKey(code), LIFETIME_S)
      .expire(namesKey(code), LIFETIME_S)
      .exec();
    return { ok: true, player: { id, name }, key: `${id}.${secret}` };
  }

  async resume(
    code: string,
    key: string,
  ): Promise<Result<{ player: Player }, 'no-game' | 'no-player'>> {
    const { client } = this.redis;
    if (!(await client.exists(gameKey(code)))) {
      return { ok: false, error: 'no-game' };
    }
    const [id, secret = ''] = key.split('.');
    const player = await this.findPlayer(code, id);
    return player && isSame(player.secret, secret)
      ? { ok: true, player: { id, name: player.name } }
      : { ok: false, error: 'no-player' };
  }

  async listPlayers(code: string): Promise<Player[]> {
    const players = await this.redis.client.hGetAll(playersKey(code));
    return Object.entries(players).map(([id, json]) => ({
      id,
      name: (JSON.parse(json) as StoredPlayer).name,
    }));
  }

  async removePlayer(code: string, id: string): Promise<void> {
    const player = await this.findPlayer(code, id);
    if (!player) return;
    await this.redis.client
      .multi()
      .hDel(playersKey(code), id)
      .hDel(namesKey(code), player.name.toLowerCase())
      .exec();
  }

  async close(code: string): Promise<void> {
    await this.redis.client.del([
      gameKey(code),
      playersKey(code),
      namesKey(code),
      answersKey(code),
    ]);
  }

  private async findPlayer(
    code: string,
    id: string,
  ): Promise<StoredPlayer | null> {
    const json = await this.redis.client.hGet(playersKey(code), id);
    return json === null ? null : (JSON.parse(json) as StoredPlayer);
  }
}
