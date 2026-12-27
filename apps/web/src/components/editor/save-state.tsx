import { loginHref } from '@/lib/account';
import type { SaveStatus } from '@/lib/autosaver';

const TEXT: Record<SaveStatus, string> = {
  saved: 'Збережено',
  waiting: 'Зберігаю…',
  saving: 'Зберігаю…',
  failed: 'Не вдалося зберегти. Пробую ще раз, не закривай сторінку.',
  conflict: 'Вікторину змінено в іншій вкладці, тому тут вона не зберігається.',
  'signed-out': 'Вхід закінчився, тому зміни не зберігаються.',
};

export function SaveState({
  status,
  path,
}: {
  status: SaveStatus;
  path: string;
}) {
  const isProblem = !['saved', 'waiting', 'saving'].includes(status);
  return (
    <p
      role="status"
      className={
        isProblem
          ? 'rounded-xl bg-sure px-4 py-2 font-medium text-ink'
          : 'text-mist'
      }
    >
      {TEXT[status]}{' '}
      {status === 'conflict' && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="font-semibold underline underline-offset-4"
        >
          Відкрити новішу
        </button>
      )}
      {status === 'signed-out' && (
        // A new tab: the unsaved text stays on this one.
        <a
          href={loginHref(path)}
          target="_blank"
          className="font-semibold underline underline-offset-4"
        >
          Увійти
        </a>
      )}
    </p>
  );
}
