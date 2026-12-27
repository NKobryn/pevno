import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Autosaver, type SaveResult } from './autosaver';

const ok = (version: number): Promise<SaveResult> =>
  Promise.resolve({ version: version + 1 });

describe('Autosaver', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('sends only the last draft after a pause', async () => {
    const save = vi.fn(ok);
    const saver = new Autosaver<string>(1, save);
    saver.push('a');
    saver.push('ab');
    expect(saver.status).toBe('waiting');
    await vi.runAllTimersAsync();
    expect(save.mock.calls).toEqual([[1, 'ab']]);
    expect(saver.status).toBe('saved');
  });

  it('waits for the running save and continues from its version', async () => {
    const finish: ((result: SaveResult) => void)[] = [];
    const save = vi.fn(
      () => new Promise<SaveResult>((resolve) => finish.push(resolve)),
    );
    const saver = new Autosaver<string>(1, save);
    saver.push('a');
    await vi.advanceTimersByTimeAsync(1_000);
    saver.push('b');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(save).toHaveBeenCalledTimes(1);
    finish[0]({ version: 2 });
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenLastCalledWith(2, 'b');
  });

  it('tries again after a failure', async () => {
    const save = vi.fn(ok).mockRejectedValueOnce(new Error('offline'));
    const saver = new Autosaver<string>(1, save);
    saver.push('a');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(saver.status).toBe('failed');
    await vi.runAllTimersAsync();
    expect(save).toHaveBeenLastCalledWith(1, 'a');
    expect(saver.status).toBe('saved');
  });

  it('stops when the quiz was changed elsewhere', async () => {
    const save = vi.fn(() =>
      Promise.resolve<SaveResult>({ error: 'conflict' }),
    );
    const saver = new Autosaver<string>(1, save);
    saver.push('a');
    expect(await saver.flush()).toBe('conflict');
    saver.push('b');
    await vi.runAllTimersAsync();
    expect(save).toHaveBeenCalledTimes(1);
  });
});
