import type { ReviewedQuestion } from '@pevno/contract';
import type { Outcome } from '@pevno/contract/stakes';
import { expect, test } from 'vitest';
import { hardestFirst, ownMap, sumOutcomes, toRepeat } from './report';

const reviewed = (outcome: Outcome | null): ReviewedQuestion => ({
  text: outcome ?? 'silent',
  right: 'a',
  explanation: '',
  mine: outcome && {
    option: 'a',
    stake: outcome === 'known' || outcome === 'illusion' ? 'sure' : 'guess',
    outcome,
  },
});
const review = (['known', 'lucky', null, 'gap', 'illusion'] as const).map(
  reviewed,
);

test('a player sees what to repeat, the most deceptive first', () => {
  expect(toRepeat(review).map(({ text }) => text)).toEqual([
    'illusion',
    'gap',
    'silent',
    'lucky',
  ]);
});

test('the map counts answers, not silence', () => {
  const { counts, stakes } = ownMap(review);
  expect(counts).toEqual({ known: 1, lucky: 1, gap: 1, illusion: 1 });
  expect(stakes.sure).toEqual({ right: 1, total: 2 });
  expect(stakes.think.total).toBe(0);
});

test('a group starts with the question that deceived the most people', () => {
  const of = (text: string, outcomes: Record<Outcome, number>) => ({
    text,
    right: '',
    outcomes,
    silent: 0,
  });
  const questions = [
    of('easy', { known: 3, lucky: 0, gap: 0, illusion: 0 }),
    of('hard', { known: 0, lucky: 0, gap: 3, illusion: 0 }),
    of('trap', { known: 1, lucky: 0, gap: 0, illusion: 2 }),
  ];
  expect(hardestFirst(questions).map(({ text }) => text)).toEqual([
    'trap',
    'hard',
    'easy',
  ]);
  expect(sumOutcomes(questions)).toEqual({
    known: 4,
    lucky: 0,
    gap: 3,
    illusion: 2,
  });
});
