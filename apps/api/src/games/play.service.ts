import { Injectable } from '@nestjs/common';
import type { Answer, Phase, Result } from '@pevno/contract';
import type { Question } from '@pevno/contract/quiz';
import { RedisService } from '../redis/redis.service.js';
import {
  answersKey,
  gameKey,
  GamesService,
  LIFETIME_S,
} from './games.service.js';
import type { Snapshot, Turn } from './views.js';

/**
 * Redis runs a script as one step, so nothing can happen between the check and
 * the change. The timer, the last answer and the host's click may all try to
 * end a question at once: only the first one does.
 */
const MOVE = `
if redis.call('HGET', KEYS[1], 'phase') ~= ARGV[1]
  or redis.call('HGET', KEYS[1], 'index') ~= ARGV[2] then return 0 end
redis.call('HSET', KEYS[1], 'phase', ARGV[3], 'index', ARGV[4], 'endsAt', ARGV[5])
return 1`;

/** The answer that counts: this one or an earlier one. Empty if too late. */
const ANSWER = `
if redis.call('HGET', KEYS[1], 'phase') ~= 'question'
  or redis.call('HGET', KEYS[1], 'index') ~= ARGV[1] then return '' end
redis.call('HSETNX', KEYS[2], ARGV[2], ARGV[3])
redis.call('EXPIRE', KEYS[2], ARGV[4])
return redis.call('HGET', KEYS[2], ARGV[2])`;

const fieldOf = (index: number, playerId: string) => `${index}:${playerId}`;

/** How a game moves: lobby → question → reveal → question → … → finished. */
@Injectable()
export class PlayService {
  constructor(
    private readonly redis: RedisService,
    private readonly games: GamesService,
  ) {}

  async getSnapshot(code: string): Promise<Snapshot | null> {
    const { client } = this.redis;
    const [game, players, answers] = await Promise.all([
      client.hGetAll(gameKey(code)),
      this.games.listPlayers(code),
      client.hGetAll(answersKey(code)),
    ]);
    if (!game.questions) return null;
    return {
      ownerId: game.ownerId,
      title: game.title,
      isDemo: 'isDemo' in game,
      turn: {
        phase: game.phase as Phase,
        index: Number(game.index),
        endsAt: Number(game.endsAt),
      },
      questions: JSON.parse(game.questions) as Question[],
      players,
      answerOf: (index, playerId) => {
        const json = answers[fieldOf(index, playerId)];
        return json ? (JSON.parse(json) as Answer) : null;
      },
    };
  }

  /** The turn after `from`, or null if the game is not there any more. */
  async next(
    code: string,
    from: Pick<Turn, 'phase' | 'index'>,
  ): Promise<Turn | null> {
    const snapshot = await this.getSnapshot(code);
    if (!snapshot) return null;
    const { questions } = snapshot;

    let to: Turn;
    if (from.phase === 'question') {
      to = { phase: 'reveal', index: from.index, endsAt: 0 };
    } else if (from.phase === 'finished') {
      return null;
    } else {
      const index = from.phase === 'lobby' ? 0 : from.index + 1;
      to =
        index < questions.length
          ? {
              phase: 'question',
              index,
              endsAt: Date.now() + questions[index].seconds * 1_000,
            }
          : { phase: 'finished', index: from.index, endsAt: 0 };
    }
    const moved = await this.redis.client.eval(MOVE, {
      keys: [gameKey(code)],
      arguments: [from.phase, from.index, to.phase, to.index, to.endsAt].map(
        String,
      ),
    });
    return moved === 1 ? to : null;
  }

  async answer(
    code: string,
    playerId: string,
    index: number,
    { option, stake }: Answer,
  ): Promise<Result<{ mine: Answer }, 'too-late'>> {
    const json = await this.redis.client.eval(ANSWER, {
      keys: [gameKey(code), answersKey(code)],
      arguments: [
        String(index),
        fieldOf(index, playerId),
        JSON.stringify({ option, stake } satisfies Answer),
        String(LIFETIME_S),
      ],
    });
    return typeof json === 'string' && json
      ? { ok: true, mine: JSON.parse(json) as Answer }
      : { ok: false, error: 'too-late' };
  }
}
