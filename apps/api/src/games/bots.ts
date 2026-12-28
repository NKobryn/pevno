import type { Answer } from '@pevno/contract';
import type { Question } from '@pevno/contract/quiz';
import type { StakeId } from '@pevno/contract/stakes';

/** Company for someone who tries the game alone. They say that they are bots. */
export const BOT_NAMES = [
  'Аліса',
  'Богдан',
  'Віра',
  'Гліб',
  'Дарина',
  'Євген',
].map((name) => `${name} (бот)`);

function pick<T>(weights: [T, number][], random: () => number): T {
  let left = random() * weights.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [value, weight] of weights) {
    left -= weight;
    if (left < 0) return value;
  }
  return weights[weights.length - 1][0];
}

/**
 * Bots play like people do: about half are right, the rest mostly fall for the
 * tempting option, which the sample quiz puts first, and are often sure of it.
 */
export function botAnswer(
  { options, right }: Question,
  random: () => number = Math.random,
): Answer {
  const option = pick(
    options.map((_, index): [number, number] => [
      index,
      index === right ? 5 : index === 0 ? 3 : 1,
    ]),
    random,
  );
  const stake = pick<StakeId>(
    [
      ['guess', 2],
      ['think', 4],
      ['sure', 4],
    ],
    random,
  );
  return { option, stake };
}

/** Nobody answers at once, and nobody waits for the last second. */
export const botDelay = (
  { seconds }: Question,
  random: () => number = Math.random,
) => Math.min(1_000 + random() * 3_500, seconds * 700);
