import type { StakeId } from '@pevno/contract/stakes';

// The rules of the game. Nothing here knows about Redis or sockets, so every
// rule can be checked by a plain unit test: see scoring.spec.ts.

/** Whether the chosen option is the right one. No answer (null) is wrong. */
export function isRightAnswer(
  question: { right: number | null },
  option: number | null,
): boolean {
  // TODO: step 1
  return false;
}

/** Points for one question. Whoever did not answer has not staked: 0. */
export function pointsFor(stake: StakeId | null, isRight: boolean): number {
  // TODO: step 2
  return 0;
}

/**
 * Puts the players in order, most points first. Equal points share a place and
 * the next place is skipped: 1, 2, 2, 4. The given array stays as it was.
 */
export function rank<T extends { points: number }>(
  players: T[],
): (T & { place: number })[] {
  // TODO: step 3
  return players.map((player) => ({ ...player, place: 1 }));
}
