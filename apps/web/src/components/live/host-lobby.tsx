'use client';

import type { LobbyPlayer } from '@pevno/contract';
import { LIMITS } from '@pevno/contract/quiz';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HOME } from '@/lib/account';
import { spaced } from '@/lib/game-code';
import { questionsCount } from '@/lib/quiz';
import { ask, socket } from '@/lib/socket';
import { useLive } from '@/lib/use-live';
import { Logo } from '../logo';

/** The big screen that players look at while they join. */
export function HostLobby({
  code,
  hostKey,
  title,
  questionCount,
  address,
  isLocal,
  qr,
}: {
  code: string;
  hostKey: string;
  title: string;
  questionCount: number;
  /** Where to type the code, without "https://". */
  address: string;
  isLocal: boolean;
  qr: React.ReactNode;
}) {
  const router = useRouter();
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [isOver, setIsOver] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  const isOnline = useLive(async () => {
    const result = await ask('host:open', { code, key: hostKey });
    if (result.ok) setPlayers(result.players);
    else setIsOver(true);
  });

  useEffect(() => {
    const close = () => setIsOver(true);
    socket.on('lobby:players', setPlayers);
    socket.on('game:closed', close);
    return () => {
      socket.off('lobby:players', setPlayers);
      socket.off('game:closed', close);
    };
  }, []);

  const finish = async () => {
    if (players.length > 0 && !isAsking) {
      setIsAsking(true);
      return;
    }
    await ask('host:close').catch(() => undefined); // an abandoned game disappears by itself
    router.push(HOME);
  };

  if (isOver) {
    return (
      <main className="container-page py-6">
        <Logo />
        <h1 className="mt-20 text-3xl font-bold sm:text-5xl">Гру закінчено</h1>
        <button
          type="button"
          onClick={() => router.push(HOME)}
          className="mt-8 btn-main"
        >
          До моїх вікторин
        </button>
      </main>
    );
  }

  return (
    <>
      <header className="container-page flex flex-wrap items-center justify-between gap-4 py-6">
        <Logo />
        <div className="flex flex-wrap items-center gap-3">
          {isAsking && (
            <>
              <span role="alert">Гравці вийдуть з гри.</span>
              <button
                type="button"
                onClick={() => setIsAsking(false)}
                className="btn-line"
              >
                Залишитися
              </button>
            </>
          )}
          <button type="button" onClick={finish} className="btn-line">
            Закінчити
          </button>
        </div>
      </header>

      <main className="container-page pb-16">
        <div className="grid items-center gap-8 card p-6 sm:grid-cols-[1fr_15rem] sm:p-10 lg:grid-cols-[1fr_19rem]">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold wrap-anywhere sm:text-2xl">
              {title}
            </h1>
            <p className="mt-1 text-ink-soft">
              {questionsCount(questionCount)}
            </p>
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
          <p className="mt-8 rounded-xl bg-think px-4 py-3 text-ink">
            Телефон не відкриє адресу localhost. Щоб грати з телефонів, запусти
            сайт командою{' '}
            <code className="font-semibold">npm run dev:phone</code>.
          </p>
        )}

        <section aria-labelledby="players" className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="players" className="text-2xl font-bold sm:text-3xl">
              Гравці{' '}
              <span aria-live="polite" className="text-think">
                {players.length}
              </span>
            </h2>
            <p role="status" className="text-mist">
              {!isOnline
                ? 'З’єднуюся з ігровим сервером…'
                : players.length >= LIMITS.players
                  ? 'Кімната повна.'
                  : ''}
            </p>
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
                      ? 'bg-ivory text-ink'
                      : 'border-2 border-dashed border-felt-line text-mist'
                  }`}
                >
                  {name}
                  {!isOnline && (
                    <span className="sr-only">, не на зв’язку</span>
                  )}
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
      </main>
    </>
  );
}
