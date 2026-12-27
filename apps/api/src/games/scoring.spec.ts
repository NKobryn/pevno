import { isRightAnswer, pointsFor, rank } from './scoring.js';

describe('isRightAnswer', () => {
  it('accepts only the right option', () => {
    expect(isRightAnswer({ right: 2 }, 2)).toBe(true);
    expect(isRightAnswer({ right: 2 }, 1)).toBe(false);
  });

  it('accepts the first option, whose index is 0', () => {
    expect(isRightAnswer({ right: 0 }, 0)).toBe(true);
  });

  it('counts silence (null) as wrong', () => {
    expect(isRightAnswer({ right: 0 }, null)).toBe(false);
    expect(isRightAnswer({ right: null }, null)).toBe(false);
  });
});

describe('pointsFor', () => {
  it('pays for a right answer by its stake', () => {
    expect(pointsFor('guess', true)).toBe(50);
    expect(pointsFor('sure', true)).toBe(100);
  });

  it('takes 100 points for a confident mistake', () => {
    expect(pointsFor('sure', false)).toBe(-100);
  });

  it('gives 0 to a player who did not answer', () => {
    expect(pointsFor(null, false)).toBe(0);
  });
});

describe('rank', () => {
  it('puts the best player first', () => {
    const table = rank([
      { name: 'Ann', points: 50 },
      { name: 'Bob', points: 100 },
    ]);
    expect(table).toEqual([
      { name: 'Bob', points: 100, place: 1 },
      { name: 'Ann', points: 50, place: 2 },
    ]);
  });

  it('shares a place between equal points: 1, 2, 2, 4', () => {
    const players = [0, 50, 100, 50].map((points) => ({ points }));
    expect(rank(players).map(({ place }) => place)).toEqual([1, 2, 2, 4]);
  });

  it('does not change the given array', () => {
    const players = [{ points: 0 }, { points: 100 }];
    rank(players);
    expect(players).toEqual([{ points: 0 }, { points: 100 }]);
  });
});
