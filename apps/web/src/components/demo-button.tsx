'use client';

import { useState, useTransition } from 'react';
import { startDemo } from '@/actions/games';
import { isAwake, waitUntilAwake } from '@/lib/wake';

/** Starts a game with bots in one click, even if the server is asleep. */
export function DemoButton() {
  const [status, setStatus] = useState<'' | 'waking' | 'failed'>('');
  const [isPending, startTransition] = useTransition();

  const start = () =>
    startTransition(async () => {
      setStatus('');
      if (!(await isAwake())) {
        setStatus('waking');
        if (!(await waitUntilAwake())) {
          setStatus('failed');
          return;
        }
      }
      await startDemo();
    });

  return (
    <div className="contents">
      <button
        type="button"
        onClick={start}
        disabled={isPending}
        className="btn-main min-h-14 px-7 text-lg"
      >
        {isPending ? 'Готую гру…' : 'Спробувати з ботами'}
      </button>
      <p role="status" className="order-last w-full text-mist empty:hidden">
        {status === 'waking' &&
          isPending &&
          'Сервер прокидається після перерви. Це триває до хвилини.'}
        {status === 'failed' && 'Сервер не відповідає. Спробуй трохи пізніше.'}
      </p>
    </div>
  );
}
