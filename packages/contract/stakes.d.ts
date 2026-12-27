export type StakeId = 'guess' | 'think' | 'sure';

/**
 * Points for a right and a wrong answer. Honesty wins: "think" pays off from a
 * 50% chance of being right, "sure" from about 78%.
 */
export declare const STAKES: Readonly<
  Record<StakeId, { readonly right: number; readonly wrong: number }>
>;
