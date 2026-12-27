import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { enterAsGuest } from '@/actions/account';
import { ProviderIcon } from '@/components/account/provider-icon';
import { Logo } from '@/components/logo';
import { SubmitButton } from '@/components/submit-button';
import { PROVIDER_NAMES, safePath } from '@/lib/account';
import { getProviders } from '@/lib/oauth';
import { getUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Вхід' };

const ERRORS: Record<string, string> = {
  cancelled: 'Вхід скасовано. Можна спробувати ще раз або обрати інший спосіб.',
  failed: 'Не вдалося увійти. Спробуй ще раз.',
};

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const query = await searchParams;
  const next = safePath(first(query.next));
  const error = ERRORS[first(query.error) ?? ''];
  const [user, providers] = await Promise.all([getUser(), getProviders()]);
  if (user && !user.isGuest) redirect(next);

  return (
    <>
      <header className="container-page py-6">
        <Logo />
      </header>
      <main className="container-page flex justify-center pt-6 pb-20 sm:pt-12">
        <div className="w-full max-w-md card p-6 sm:p-9">
          <h1 className="text-2xl font-bold sm:text-3xl">
            {user ? 'Збережи свої вікторини' : 'Склади свою вікторину'}
          </h1>
          <p className="mt-3 text-ink-soft">
            {user
              ? 'Усе, створене без акаунта, перейде в нього після входу.'
              : 'Акаунт потрібен лише авторам. Гравці заходитимуть без нього.'}
          </p>
          {error && (
            <p
              role="alert"
              className="mt-5 rounded-xl bg-sure/35 px-4 py-3 font-medium"
            >
              {error}
            </p>
          )}

          <div className="mt-7 space-y-3">
            {providers.map(({ id }) => (
              // Not a Link: it leaves the site and must not be prefetched.
              <a
                key={id}
                href={`/auth/${id}?next=${encodeURIComponent(next)}`}
                className="btn-card min-h-13 w-full bg-white"
              >
                <ProviderIcon id={id} />
                Продовжити з {PROVIDER_NAMES[id]}
              </a>
            ))}
            {!user && (
              <form action={enterAsGuest}>
                <input type="hidden" name="next" value={next} />
                <SubmitButton
                  className={`w-full ${providers.length ? 'btn hover:bg-ink/5' : 'btn-main'}`}
                >
                  Спробувати без акаунта
                </SubmitButton>
              </form>
            )}
            {user && providers.length === 0 && (
              <p>Вхід через Google і GitHub ще не налаштовано.</p>
            )}
          </div>
          {!user && (
            <p className="mt-4 text-sm text-ink-soft">
              Без акаунта вікторини відкриваються лише в цьому браузері й
              зберігаються 30 днів.
            </p>
          )}
        </div>
      </main>
    </>
  );
}
