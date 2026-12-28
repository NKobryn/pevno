'use client';

import { Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';

/** Asks first: what is deleted cannot be brought back. */
export function DeleteButton({
  label,
  action,
  onFelt = false,
}: {
  label: string;
  action: () => Promise<void>;
  onFelt?: boolean;
}) {
  const [isAsking, setIsAsking] = useState(false);
  const [isPending, startTransition] = useTransition();

  // `relative` lifts the buttons above the link that covers the card.
  if (!isAsking) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => setIsAsking(true)}
        className={`relative -mr-2 grid size-11 place-items-center rounded-xl ${
          onFelt
            ? 'text-mist hover:bg-felt-deep hover:text-paper'
            : 'text-ink-soft hover:bg-ink/8 hover:text-ink'
        }`}
      >
        <Trash2 className="size-5" aria-hidden="true" />
      </button>
    );
  }
  return (
    <div className="relative flex gap-2">
      <button
        type="button"
        autoFocus
        onClick={() => setIsAsking(false)}
        className={`btn min-h-11 px-3 ${onFelt ? 'hover:bg-felt-deep' : 'hover:bg-ink/8'}`}
      >
        Залишити
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => startTransition(action)}
        className="btn min-h-11 bg-sure px-3 text-ink hover:brightness-95"
      >
        Видалити
      </button>
    </div>
  );
}
