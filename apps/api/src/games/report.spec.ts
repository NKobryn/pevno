import type { Answer } from '@pevno/contract';
import { reportOf, reviewOf } from './report.js';
import type { Snapshot } from './views.js';

const question = (text: string) => ({
  text,
  options: ['yes', 'no'],
  right: 0,
  seconds: 20,
  explanation: `why ${text}`,
  imageId: null,
});
const answers: Record<string, Answer> = {
  '0:ann': { option: 0, stake: 'sure' },
  '0:bob': { option: 1, stake: 'think' },
  '0:eve': { option: 0, stake: 'guess' },
  '1:ann': { option: 1, stake: 'sure' },
  '1:bob': { option: 1, stake: 'guess' },
};
const snapshot: Snapshot = {
  ownerId: 'host',
  title: 'Quiz',
  isDemo: false,
  turn: { phase: 'finished', index: 1, endsAt: 0 },
  questions: [question('one'), question('two')],
  players: ['ann', 'bob', 'eve'].map((id) => ({ id, name: id })),
  answerOf: (index, id) => answers[`${index}:${id}`] ?? null,
};

describe('the knowledge map', () => {
  it('counts every answer of the group in one square', () => {
    const { questions, stakes } = reportOf(snapshot);
    expect(questions).toEqual([
      {
        text: 'one',
        right: 'yes',
        outcomes: { known: 1, lucky: 1, gap: 0, illusion: 1 },
        silent: 0,
      },
      {
        text: 'two',
        right: 'yes',
        outcomes: { known: 0, lucky: 0, gap: 1, illusion: 1 },
        silent: 1,
      },
    ]);
    expect(stakes).toEqual({
      guess: { right: 1, total: 2 },
      think: { right: 0, total: 1 },
      sure: { right: 1, total: 2 },
    });
  });

  it('shows a player their own answers, silence included', () => {
    const [one, two] = reviewOf(snapshot, 'eve');
    expect(one).toEqual({
      text: 'one',
      right: 'yes',
      explanation: 'why one',
      mine: { option: 'yes', stake: 'guess', outcome: 'lucky' },
    });
    expect(two.mine).toBeNull();
  });
});
