import type { LobbyPlayer } from '@pevno/contract';
import { LIMITS } from '@pevno/contract/quiz';
import { X } from 'lucide-react';
import { spaced } from '@/lib/game-code';
import { questionsCount } from '@/lib/quiz';
import { socket } from '@/lib/socket';

export interface LobbyInfo {
  code: string;
  title: string;
  questionCount: number;
  /** Where to type the code, without "https://". */
  address: string;
  isLocal: boolean;
  qr: React.ReactNode;
}

/** The big screen that players look at while they join. */
export function HostLobby({
  info: { code, title, questionCount, address, isLocal, qr },
  players,
  isOnline,
  onStart,
}: {
  info: LobbyInfo;
  players: LobbyPlayer[];
  isOnline: boolean;
  onStart: () => void;
}) {
  return (
    <>
      <div className="grid items-center gap-8 card p-6 sm:grid-cols-[1fr_15rem] sm:p-10 lg:grid-cols-[1fr_19rem]">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold wrap-anywhere sm:text-2xl">
            {title}
          </h1>
          <p className="mt-1 text-ink-soft">{questionsCount(questionCount)}</p>
          <p className="mt-8 text-lg">
            Наведи камеру на QR або відкрий{' '}
            <strong className="wrap-anywhere">{address}</strong> і введи код
          </p>
          <p className="mt-4 font-display text-5xl font-bold whitespace-nowrap tabular-nums sm:text-6xl lg:text-8xl">
            {spaced(code)}
          </p>
        </div>
        <div className="mx-auto w-full max-w-60 sm:max-w-none">{qr}</div>
      </div>

      {isLocal && (
        <p className="mt-8 rounded-xl bg-felt-deep px-4 py-3 text-mist">
          Телефон не відкриє адресу localhost. Щоб грати з телефонів, запусти
          сайт командою <code className="font-semibold">npm run dev:phone</code>
          .
        </p>
      )}

      <section aria-labelledby="players" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="players" className="text-2xl font-bold sm:text-3xl">
            Гравці{' '}
            <span aria-live="polite" className="text-accent">
              {players.length}
            </span>
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            {players.length >= LIMITS.players && (
              <p className="text-mist">Кімната повна.</p>
            )}
            <button
              type="button"
              disabled={!isOnline || players.length === 0}
              onClick={onStart}
              className="btn-main min-h-14 px-8 text-lg"
            >
              Почати гру
            </button>
          </div>
        </div>
        {players.length === 0 ? (
          <p className="mt-4 text-lg text-mist">
            Імена з’являться тут, щойно хтось увійде.
          </p>
        ) : (
          <ul className="mt-5 flex flex-wrap gap-3">
            {players.map(({ id, name, isOnline }) => (
              <li
                key={id}
                className={`flex animate-deal items-center rounded-xl pl-4 text-lg font-semibold ${
                  isOnline
                    ? 'bg-paper text-ink'
                    : 'border-2 border-dashed border-felt-line text-mist'
                }`}
              >
                {name}
                {!isOnline && <span className="sr-only">, не на зв’язку</span>}
                <button
                  type="button"
                  aria-label={`Прибрати гравця ${name}`}
                  onClick={() =>
                    socket.emit('host:remove', { id }, () => undefined)
                  }
                  className="grid size-11 place-items-center rounded-xl opacity-60 hover:opacity-100"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
