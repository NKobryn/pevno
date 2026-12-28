'use client';

import { startTransition, useEffect, useEffectEvent, useState } from 'react';
import { Logo } from '@/components/logo';
import { isAwake, waitUntilAwake } from '@/lib/wake';

/** Usually the server is only asleep, and then the page opens by itself. */
export default function ErrorPage({ retry }: { retry: () => void }) {
  const [isWaking, setIsWaking] = useState(false);

  const open = useEffectEvent(() => startTransition(retry));

  useEffect(() => {
    let isCurrent = true;
    const wake = async () => {
      // An awake server means a different problem: do not reload for ever.
      if ((await isAwake()) || !isCurrent) return;
      setIsWaking(true);
      const woke = await waitUntilAwake();
      if (!isCurrent) return;
      if (woke) open();
      else setIsWaking(false);
    };
    void wake();
    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <main className="container-page py-6">
      <Logo />
      <h1 className="mt-20 text-3xl font-bold sm:text-5xl">
        {isWaking ? 'Сервер прокидається' : 'Сервер не відповідає'}
      </h1>
      <p role="status" className="mt-4 max-w-lg text-lg text-mist">
        {isWaking
          ? 'Після перерви це триває до хвилини. Сторінка відкриється сама.'
          : 'Збережене нікуди не поділося. Зачекай трохи й спробуй ще раз.'}
      </p>
      {!isWaking && (
        <button type="button" onClick={retry} className="mt-8 btn-main">
          Спробувати ще раз
        </button>
      )}
    </main>
  );
}
