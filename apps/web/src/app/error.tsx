'use client';

import { Logo } from '@/components/logo';

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="container-page py-6">
      <Logo />
      <h1 className="mt-20 text-3xl font-bold sm:text-5xl">
        Сервер не відповідає
      </h1>
      <p className="mt-4 max-w-lg text-lg text-mist">
        Збережене нікуди не поділося. Зачекай трохи й спробуй ще раз.
      </p>
      <button type="button" onClick={retry} className="mt-8 btn-main">
        Спробувати ще раз
      </button>
    </main>
  );
}
