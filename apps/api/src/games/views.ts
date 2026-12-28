import type {
  Answer,
  HostState,
  OpenQuestion,
  Phase,
  PlayerState,
  Standing,
} from '@pevno/contract';
import type { Question } from '@pevno/contract/quiz';
import type { StakeId } from '@pevno/contract/stakes';
import type { Player } from './games.service.js';
import { reportOf, reviewOf } from './report.js';
import { isRightAnswer, pointsFor, rank } from './scoring.js';

export interface Turn {
  phase: Phase;
  index: number;
  endsAt: number;
}

/** Everything about one game at one moment. */
export interface Snapshot {
  ownerId: string;
  title: string;
  /** With bots instead of people. */
  isDemo: boolean;
  turn: Turn;
  questions: Question[];
  players: Player[];
  answerOf: (index: number, playerId: string) => Answer | null;
}

/** Field by field: the right answer must not slip out with the rest. */
const open = ({ text, options, seconds, imageId }: Question): OpenQuestion => ({
  text,
  options,
  seconds,
  imageId,
});

export function resultOf(
  { questions, answerOf }: Snapshot,
  index: number,
  id: string,
) {
  const answer = answerOf(index, id);
  const isRight = isRightAnswer(questions[index], answer?.option ?? null);
  return {
    answer,
    isRight,
    points: pointsFor(answer?.stake ?? null, isRight),
  };
}

/**
 * Points are never stored, only counted from the answers. So nothing can be
 * added twice, whatever is repeated after a lost connection.
 */
export function standingsOf(snapshot: Snapshot): Standing[] {
  const { turn, players, questions } = snapshot;
  const revealed =
    turn.phase === 'lobby'
      ? 0
      : turn.phase === 'question'
        ? turn.index // the running question is still a secret
        : turn.index + 1;
  return rank(
    players.map(({ id, name }) => ({
      id,
      name,
      points: questions
        .slice(0, revealed)
        .reduce(
          (sum, _, index) => sum + resultOf(snapshot, index, id).points,
          0,
        ),
    })),
  );
}

const roundOf = ({ turn: { index }, questions }: Snapshot) => ({
  index,
  total: questions.length,
  question: open(questions[index]),
});

/** `right` is always there: a game takes only finished questions. */
const secretOf = ({ turn, questions }: Snapshot) => ({
  right: questions[turn.index].right!,
  explanation: questions[turn.index].explanation,
});

export function hostView(snapshot: Snapshot): HostState {
  const { turn, players, questions, answerOf } = snapshot;
  const { phase, index, endsAt } = turn;
  if (phase === 'lobby') return { phase };
  if (phase === 'finished') {
    return { phase, ...reportOf(snapshot) };
  }

  const answers = players.flatMap(({ id }) => answerOf(index, id) ?? []);
  if (phase === 'question') {
    return { phase, ...roundOf(snapshot), endsAt, answered: answers.length };
  }
  const votes = questions[index].options.map((): Record<StakeId, number> => ({
    guess: 0,
    think: 0,
    sure: 0,
  }));
  for (const { option, stake } of answers) votes[option][stake] += 1;
  return {
    phase,
    ...roundOf(snapshot),
    ...secretOf(snapshot),
    votes,
    standings: standingsOf(snapshot),
  };
}

export function playerView(
  snapshot: Snapshot,
  id: string,
  standings = standingsOf(snapshot),
): PlayerState {
  const { phase, index, endsAt } = snapshot.turn;
  if (phase === 'lobby') return { phase };
  if (phase === 'question') {
    const mine = snapshot.answerOf(index, id);
    return { phase, ...roundOf(snapshot), endsAt, mine };
  }

  const me = standings.find((standing) => standing.id === id);
  const score = {
    points: me?.points ?? 0,
    place: me?.place ?? standings.length,
    players: standings.length,
  };
  if (phase === 'finished') {
    return { phase, score, review: reviewOf(snapshot, id) };
  }
  const { answer, isRight, points } = resultOf(snapshot, index, id);
  return {
    phase,
    ...roundOf(snapshot),
    ...secretOf(snapshot),
    mine: answer,
    isRight,
    gained: points,
    score,
  };
}
