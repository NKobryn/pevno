import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JoinFailure, Result } from '@pevno/contract';
import { LIMITS, problemsOf, type Question } from '@pevno/contract/quiz';
import { QuizzesService } from '../quizzes/quizzes.service.js';
import { SAMPLE } from '../quizzes/sample.js';
import { RedisService } from '../redis/redis.service.js';
import { BOT_NAMES } from './bots.js';

/** Nobody has to clean up: an abandoned game disappears by itself. */
export const LIFETIME_S = 6 * 3_600;

export const gameKey = (code: string) => `game:${code}`;
const playersKey = (code: string) => `game:${code}:players`;
const namesKey = (code: string) => `game:${code}:names`;
export const answersKey = (code: string) => `game:${code}:answers`;

/**
 * Redis runs a script as one step. Otherwise two equal names could both get
 * in, and those who are turned away would hold the last seats for a moment.
 */
const JOIN = `
local phase = redis.call('HGET', KEYS[1], 'phase')
if not phase or phase == 'finished' then return 'no-game' end
if redis.call('HEXISTS', KEYS[2], ARGV[1]) == 1 then return 'name-taken' end
if redis.call('HLEN', KEYS[2]) >= tonumber(ARGV[4]) then return 'full' end
redis.call('HSET', KEYS[2], ARGV[1], ARGV[2])
redis.call('HSET', KEYS[3], ARGV[2], ARGV[3])
redis.call('EXPIRE', KEYS[2], ARGV[5])
redis.call('EXPIRE', KEYS[3], ARGV[5])
return ''`;

interface StoredPlayer {
  name: string;
  secret: string;
  isBot?: boolean;
}

export interface Player {
  id: string;
  name: string;
  isBot?: boolean;
}

/** The last game of this host, to find the way back after a closed tab. */
const lastGameKey = (ownerId: string) => `host:${ownerId}:game`;
const startsKey = (ownerId: string) => `host:${ownerId}:starts`;
/** More than enough for a day of lessons, too few to fill the memory. */
const STARTS_PER_HOUR = 30;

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
    return this.start(ownerId, quiz.title, questions);
  }

  /** The sample quiz with bots, to try the game without other people. */
  async createDemo(ownerId: string): Promise<{ code: string }> {
    const { title, questions } = SAMPLE;
    const game = await this.start(ownerId, title, questions, true);
    for (const name of BOT_NAMES) await this.join(game.code, name, true);
    return game;
  }

  private async start(
    ownerId: string,
    title: string,
    questions: Question[],
    isDemo = false,
  ): Promise<{ code: string }> {
    await this.countStart(ownerId);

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
      const saving = this.redis.client
        .multi()
        // The code may have been used: its old players must not come back.
        .del([playersKey(code), namesKey(code), answersKey(code)])
        .hSet(key, {
          ...(isDemo && { isDemo: 1 }),
          title,
          hostKey: newSecret(),
          questions: JSON.stringify(questions),
          phase: 'lobby',
          index: 0,
          endsAt: 0,
        });
      // A demo has no host's screen to come back to.
      if (!isDemo) saving.set(lastGameKey(ownerId), code, { EX: LIFETIME_S });
      await saving.exec();
      return { code };
    }
    throw new ConflictException('No free code, try again');
  }

  /** What anyone who knows the code may see. */
  async getPublic(code: string): Promise<{ title: string; isDemo: boolean }> {
    const [title, isDemo] = await this.redis.client.hmGet(gameKey(code), [
      'title',
      'isDemo',
    ]);
    if (title === null) throw new NotFoundException();
    return { title, isDemo: isDemo !== null };
  }

  /** The game this host has started and not finished, if there is one. */
  async getRunning(
    ownerId: string,
  ): Promise<{ code: string; title: string } | null> {
    const code = await this.redis.client.get(lastGameKey(ownerId));
    if (!code) return null;
    const game = await this.redis.client.hGetAll(gameKey(code));
    return game.ownerId === ownerId && game.phase !== 'finished'
      ? { code, title: game.title }
      : null;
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

  async isFinished(code: string): Promise<boolean> {
    const phase = await this.redis.client.hGet(gameKey(code), 'phase');
    return phase === 'finished';
  }

  async join(
    code: string,
    rawName: string,
    isBot?: boolean,
  ): Promise<Result<{ player: Player; key: string }, JoinFailure>> {
    const name = cleanName(rawName);
    if (!name) return { ok: false, error: 'bad-name' };
    const { client } = this.redis;
    const id = randomBytes(9).toString('base64url');
    const secret = newSecret();
    const failure = await client.eval(JOIN, {
      keys: [gameKey(code), namesKey(code), playersKey(code)],
      arguments: [
        name.toLowerCase(),
        id,
        JSON.stringify({ name, secret, isBot } satisfies StoredPlayer),
        String(LIMITS.players),
        String(LIFETIME_S),
      ],
    });
    if (failure) return { ok: false, error: failure as JoinFailure };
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
    return Object.entries(players).map(([id, json]) => {
      const { name, isBot } = JSON.parse(json) as StoredPlayer;
      return { id, name, isBot };
    });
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

  private async countStart(ownerId: string): Promise<void> {
    const key = startsKey(ownerId);
    const [starts] = await this.redis.client
      .multi()
      .incr(key)
      .expire(key, 3_600, 'NX')
      .execTyped();
    if (starts > STARTS_PER_HOUR) {
      throw new HttpException('Too many games', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  private async findPlayer(
    code: string,
    id: string,
  ): Promise<StoredPlayer | null> {
    const json = await this.redis.client.hGet(playersKey(code), id);
    return json === null ? null : (JSON.parse(json) as StoredPlayer);
  }
}
