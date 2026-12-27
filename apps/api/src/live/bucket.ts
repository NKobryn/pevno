/**
 * A "token bucket": every event takes a token, and tokens come back with time.
 * Allows a short burst, but not a constant flood.
 */
export class Bucket {
  private tokens: number;
  private last: number;

  constructor(
    private readonly size: number,
    private readonly perSecond: number,
    now = Date.now(),
  ) {
    this.tokens = size;
    this.last = now;
  }

  take(now = Date.now()): boolean {
    const back = ((now - this.last) / 1_000) * this.perSecond;
    this.tokens = Math.min(this.size, this.tokens + back);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}
