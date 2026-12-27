import { isRightAnswer, pointsFor, rank } from './scoring.js';

describe('isRightAnswer', () => {
  it('accepts only the right option', () => {
    expect(isRightAnswer({ right: 2 }, 2)).toBe(true);
    expect(isRightAnswer({ right: 2 }, 1)).toBe(false);
  });

  it.todo('accepts the first option, whose index is 0');
  it.todo('counts silence (null) as wrong');
});

describe('pointsFor', () => {
  it('pays for a right answer by its stake', () => {
    expect(pointsFor('guess', true)).toBe(50);
    expect(pointsFor('sure', true)).toBe(100);
  });

  it.todo('takes 100 points for a confident mistake');
  it.todo('gives 0 to a player who did not answer');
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

  it.todo('shares a place between equal points: 1, 2, 2, 4');
  it.todo('does not change the given array');
});
