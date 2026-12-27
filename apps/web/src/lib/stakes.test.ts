import { describe, expect, it } from 'vitest';
import { outcomeOf, signed, STAKES } from './stakes';

describe('STAKES', () => {
  /** The stake with the best average result for a real chance of being right. */
  const best = (chance: number) =>
    STAKES.map((stake) => ({
      id: stake.id,
      average: chance * stake.right + (1 - chance) * stake.wrong,
    })).sort((a, b) => b.average - a.average)[0].id;

  it('rewards honesty: each stake wins in its own range', () => {
    expect(best(0.25)).toBe('guess'); // one of four, at random
    expect(best(0.45)).toBe('guess');
    expect(best(0.55)).toBe('think');
    expect(best(0.75)).toBe('think');
    expect(best(0.8)).toBe('sure');
    expect(best(1)).toBe('sure');
  });
});

describe('outcomeOf', () => {
  it('tells luck from knowledge and a gap from an illusion', () => {
    expect(outcomeOf('guess', true)).toBe('lucky');
    expect(outcomeOf('guess', false)).toBe('gap');
    expect(outcomeOf('think', true)).toBe('known');
    expect(outcomeOf('sure', false)).toBe('illusion');
  });
});

describe('signed', () => {
  it('always shows the sign, except for zero', () => {
    expect([100, 0, -30].map(signed)).toEqual(['+100', '0', '−30']);
  });
});
