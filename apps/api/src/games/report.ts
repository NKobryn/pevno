import type { GameReport, ReviewedQuestion } from '@pevno/contract';
import { outcomeOf } from '@pevno/contract/stakes';
import { resultOf, type Snapshot, standingsOf } from './views.js';

/** The knowledge map of the whole group. */
export function reportOf(snapshot: Snapshot): GameReport {
  const stakes: GameReport['stakes'] = {
    guess: { right: 0, total: 0 },
    think: { right: 0, total: 0 },
    sure: { right: 0, total: 0 },
  };
  const questions = snapshot.questions.map(
    ({ text, options, right }, index) => {
      const outcomes = { known: 0, lucky: 0, gap: 0, illusion: 0 };
      let silent = 0;
      for (const { id } of snapshot.players) {
        const { answer, isRight } = resultOf(snapshot, index, id);
        if (!answer) {
          silent += 1;
          continue;
        }
        outcomes[outcomeOf(answer.stake, isRight)] += 1;
        stakes[answer.stake].total += 1;
        if (isRight) stakes[answer.stake].right += 1;
      }
      return { text, right: options[right!], outcomes, silent };
    },
  );
  return { standings: standingsOf(snapshot), questions, stakes };
}

/** The same for one player: every question with their own answer. */
export function reviewOf(snapshot: Snapshot, id: string): ReviewedQuestion[] {
  return snapshot.questions.map(
    ({ text, options, right, explanation }, index) => {
      const { answer, isRight } = resultOf(snapshot, index, id);
      return {
        text,
        right: options[right!],
        explanation,
        mine: answer && {
          option: options[answer.option],
          stake: answer.stake,
          outcome: outcomeOf(answer.stake, isRight),
        },
      };
    },
  );
}
