'use client';

import { useEffect, useState } from 'react';
import { serverNow } from '@/lib/clock';

const left = (endsAt: number) => Math.max(0, endsAt - serverNow());

/** Seconds left by the server's clock, so every screen shows the same. */
export function Countdown({
  endsAt,
  seconds,
}: {
  endsAt: number;
  /** How long the whole question lasts. */
  seconds: number;
}) {
  const [ms, setMs] = useState(() => left(endsAt));

  useEffect(() => {
    const timer = setInterval(() => setMs(left(endsAt)), 100);
    return () => clearInterval(timer);
  }, [endsAt]);

  const isEnding = ms <= 5_000;
  return (
    <div className="flex items-center gap-4">
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-felt-deep">
        <div
          className={`h-full origin-left rounded-full ${isEnding ? 'bg-accent' : 'bg-paper'}`}
          style={{
            transform: `scaleX(${Math.min(1, ms / (seconds * 1_000))})`,
          }}
        />
      </div>
      <p
        role="timer"
        aria-label="Залишилося секунд"
        className="w-12 text-right font-display text-3xl font-bold tabular-nums"
      >
        {Math.ceil(ms / 1_000)}
      </p>
    </div>
  );
}
