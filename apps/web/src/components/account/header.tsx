import Link from 'next/link';
import { leave } from '@/actions/account';
import { HOME, loginHref, type User } from '@/lib/account';
import { Logo } from '../logo';

export function Header({ user }: { user: User }) {
  return (
    <header className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-6">
      <Logo />
      <nav aria-label="Акаунт" className="flex items-center gap-5">
        <span className="max-w-40 truncate text-mist">{user.name}</span>
        {user.isGuest ? (
          <Link
            href={loginHref(HOME)}
            className="py-2 font-semibold underline-offset-4 hover:underline"
          >
            Увійти
          </Link>
        ) : (
          <form action={leave}>
            <button className="py-2 font-semibold underline-offset-4 hover:underline">
              Вийти
            </button>
          </form>
        )}
      </nav>
    </header>
  );
}
