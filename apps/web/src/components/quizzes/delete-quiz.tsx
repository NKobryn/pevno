'use client';

import { Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import { deleteQuiz } from '@/actions/quizzes';

/** Asks first: a deleted quiz cannot be brought back. */
export function DeleteQuiz({ id, title }: { id: string; title: string }) {
  const [isAsking, setIsAsking] = useState(false);
  const [isPending, startTransition] = useTransition();

  // `relative` lifts the buttons above the link that covers the card.
  if (!isAsking) {
    return (
      <button
        type="button"
        aria-label={`Видалити «${title}»`}
        onClick={() => setIsAsking(true)}
        className="relative -mr-2 grid size-11 place-items-center rounded-xl text-ink-soft hover:bg-ink/8 hover:text-ink"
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
        className="btn min-h-11 px-3 hover:bg-ink/8"
      >
        Залишити
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => startTransition(() => deleteQuiz(id))}
        className="btn min-h-11 bg-sure px-3 hover:brightness-95"
      >
        Видалити
      </button>
    </div>
  );
}
