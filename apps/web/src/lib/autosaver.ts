export type SaveResult =
  { version: number } | { error: 'conflict' | 'signed-out' | 'failed' };

export type SaveStatus =
  'saved' | 'waiting' | 'saving' | 'failed' | 'conflict' | 'signed-out';

/**
 * Saves a document while it is being edited: waits for a pause in typing,
 * never sends two saves at once and tries again after a failure. Lives outside
 * React, so an edit made right before leaving the page is still saved.
 */
export class Autosaver<T> {
  status: SaveStatus = 'saved';
  private next: { draft: T } | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  private running: Promise<void> | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(
    private version: number,
    private readonly save: (version: number, draft: T) => Promise<SaveResult>,
    private readonly delays = { pause: 700, retry: 5_000 },
  ) {}

  push(draft: T): void {
    this.next = { draft };
    // Somebody else's work is on the server now; it must not be overwritten.
    if (this.isStopped) return;
    if (this.status !== 'saving') this.setStatus('waiting');
    this.schedule(this.delays.pause);
  }

  /** Saves right away and waits for the result. */
  flush = async (): Promise<SaveStatus> => {
    clearTimeout(this.timer);
    this.running ??= this.run().finally(() => (this.running = null));
    await this.running;
    return this.status;
  };

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private get isStopped() {
    return this.status === 'conflict' || this.status === 'signed-out';
  }

  private async run(): Promise<void> {
    while (this.next && !this.isStopped) {
      const current = this.next;
      this.next = null;
      this.setStatus('saving');
      const result = await this.save(this.version, current.draft).catch(
        () => ({ error: 'failed' }) as const,
      );
      if ('error' in result) {
        this.next ??= current;
        this.setStatus(result.error);
        if (result.error === 'failed') this.schedule(this.delays.retry);
        return;
      }
      this.version = result.version;
    }
    if (!this.isStopped) this.setStatus('saved');
    clearTimeout(this.timer);
  }

  private schedule(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(this.flush, delay);
  }

  private setStatus(status: SaveStatus) {
    this.status = status;
    this.listeners.forEach((listener) => listener());
  }
}
