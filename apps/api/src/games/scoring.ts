import { STAKES, type StakeId } from '@pevno/contract/stakes';

// The rules of the game. Nothing here knows about Redis or sockets, so every
// rule can be checked by a plain unit test: see scoring.spec.ts.

/** Whether the chosen option is the right one. No answer (null) is wrong. */
export function isRightAnswer(
  question: { right: number | null },
  option: number | null,
): boolean {
  return option !== null && option === question.right;
}

/** Points for one question. Whoever did not answer has not staked: 0. */
export function pointsFor(stake: StakeId | null, isRight: boolean): number {
  if (stake === null) return 0;
  return isRight ? STAKES[stake].right : STAKES[stake].wrong;
}

/**
 * Puts the players in order, most points first. Equal points share a place and
 * the next place is skipped: 1, 2, 2, 4. The given array stays as it was.
 */
export function rank<T extends { points: number }>(
  players: T[],
): (T & { place: number })[] {
  const sorted = players.toSorted((a, b) => b.points - a.points);
  return sorted.map((player) => ({
    ...player,
    // The first player with the same points gives the place to all of them.
    place: sorted.findIndex(({ points }) => points === player.points) + 1,
  }));
}
