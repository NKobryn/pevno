import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/logo';
import { getGame } from '@/lib/game';

export const metadata: Metadata = { title: 'Увійти в гру' };

export default async function PlayPage({ searchParams }: PageProps<'/play'>) {
  const query = await searchParams;
  // "123 456" and "123-456" are fine too.
  const code = String(query.code ?? '').replace(/\D/g, '');
  if (code && (await getGame(code))) redirect(`/play/${code}`);
  const isWrong = query.code !== undefined;

  return (
    <>
      <header className="container-page py-6">
        <Logo />
      </header>
      <main className="container-page flex justify-center pt-4 pb-20 sm:pt-12">
        {/* A plain form: it works even before the scripts have loaded. */}
        <form className="w-full max-w-md card p-6 sm:p-9">
          <h1 className="text-2xl font-bold sm:text-3xl">Увійти в гру</h1>
          <label className="mt-6 block">
            <span className="font-semibold">Код з екрана ведучого</span>
            <input
              name="code"
              defaultValue={code}
              required
              autoFocus
              inputMode="numeric"
              autoComplete="off"
              maxLength={7}
              placeholder="123 456"
              aria-invalid={isWrong || undefined}
              aria-describedby={isWrong ? 'code-error' : undefined}
              className="mt-2 field text-center font-display text-3xl font-bold tabular-nums"
            />
          </label>
          {isWrong && (
            <p id="code-error" role="alert" className="mt-3 font-medium">
              Гри з таким кодом немає. Перевір цифри або запитай у ведучого.
            </p>
          )}
          <button className="mt-6 btn-main min-h-14 w-full text-lg">
            Далі
          </button>
        </form>
      </main>
    </>
  );
}
