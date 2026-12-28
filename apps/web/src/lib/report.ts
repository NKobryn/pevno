import type {
  GameReport,
  QuestionReport,
  ReviewedQuestion,
} from '@pevno/contract';
import type { Outcome } from '@pevno/contract/stakes';

type Counts = Record<Outcome, number>;

const none = (): Counts => ({ known: 0, lucky: 0, gap: 0, illusion: 0 });

export function sumOutcomes(questions: QuestionReport[]): Counts {
  const sum = none();
  for (const { outcomes } of questions) {
    for (const id of Object.keys(sum) as Outcome[]) sum[id] += outcomes[id];
  }
  return sum;
}

/** Confident mistakes first: people will not look them up by themselves. */
export const hardestFirst = (questions: QuestionReport[]) =>
  questions.toSorted(
    ({ outcomes: a }, { outcomes: b }) =>
      b.illusion - a.illusion || b.gap - a.gap || b.lucky - a.lucky,
  );

/** The player's own map, counted from their answers. */
export function ownMap(review: ReviewedQuestion[]) {
  const counts = none();
  const stakes: GameReport['stakes'] = {
    guess: { right: 0, total: 0 },
    think: { right: 0, total: 0 },
    sure: { right: 0, total: 0 },
  };
  for (const { mine } of review) {
    if (!mine) continue;
    const { stake, outcome } = mine;
    counts[outcome] += 1;
    stakes[stake].total += 1;
    if (outcome === 'known' || outcome === 'lucky') stakes[stake].right += 1;
  }
  return { counts, stakes };
}

const PRIORITY = ['illusion', 'gap', 'silent', 'lucky'] as const;

/** Everything that is not solid knowledge, the most deceptive first. */
export function toRepeat(review: ReviewedQuestion[]): ReviewedQuestion[] {
  const rank = ({ mine }: ReviewedQuestion) =>
    PRIORITY.indexOf((mine?.outcome ?? 'silent') as (typeof PRIORITY)[number]);
  return review
    .filter(({ mine }) => mine?.outcome !== 'known')
    .toSorted((a, b) => rank(a) - rank(b));
}
