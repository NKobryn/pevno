import { Bucket } from './bucket.js';

describe('Bucket', () => {
  it('allows a burst, then only as much as has come back', () => {
    const bucket = new Bucket(3, 2, 0);
    const take = (now: number) => bucket.take(now);
    expect([0, 0, 0, 0].map(take)).toEqual([true, true, true, false]);
    // Half a second gives one token back.
    expect([500, 500].map(take)).toEqual([true, false]);
  });

  it('does not save up more than its size', () => {
    const bucket = new Bucket(2, 10, 0);
    const later = [60_000, 60_000, 60_000].map((now) => bucket.take(now));
    expect(later).toEqual([true, true, false]);
  });
});
