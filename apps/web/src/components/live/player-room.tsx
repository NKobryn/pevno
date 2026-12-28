'use client';

import type { Answer, JoinFailure, PlayerState } from '@pevno/contract';
import { LIMITS } from '@pevno/contract/quiz';
import Link from 'next/link';
import { useEffect, useEffectEvent, useState, useTransition } from 'react';
import { ask, askSeated, socket } from '@/lib/socket';
import { useLive } from '@/lib/use-live';
import { Chip } from '../chip';
import { PlayerFinal } from './player-final';
import { PlayerQuestion, PlayerReveal } from './player-screens';

const FAILURES: Record<JoinFailure | 'offline', string> = {
  'no-game': 'Цю гру вже закінчено.',
  'bad-name': `Напиши ім’я, до ${LIMITS.playerName} символів.`,
  'name-taken': 'Таке ім’я вже є в грі. Додай щось своє.',
  full: 'У кімнаті вже немає місця.',
  offline: 'Сервер не відповідає. Спробуй ще раз.',
};

type Phase = 'loading' | 'form' | 'joined' | 'removed' | 'closed';

/** A player's phone: joining, coming back and the screens of the game. */
export function PlayerRoom({
  code,
  title,
  isDemo,
}: {
  code: string;
  title: string;
  /** With bots: there is no host, so the player leads the game. */
  isDemo: boolean;
}) {
  // Kept by the browser: scanning the QR again must not create a second player.
  const storageKey = `pevno:${code}`;
  const [phase, setPhase] = useState<Phase>('loading');
  const [name, setName] = useState('');
  const [game, setGame] = useState<PlayerState>({ phase: 'lobby' });
  const [isHostHere, setIsHostHere] = useState(true);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const isOnline = useLive(async () => {
    const key = localStorage.getItem(storageKey);
    if (!key) {
      setPhase((current) => (current === 'loading' ? 'form' : current));
      return;
    }
    const result = await ask('player:resume', { code, key });
    if (result.ok) {
      setName(result.name);
      setGame(result.state);
      setIsHostHere(result.isHostHere);
      setPhase('joined');
    } else {
      localStorage.removeItem(storageKey);
      setPhase(result.error === 'no-game' ? 'closed' : 'form');
    }
  });

  const leaveFor = useEffectEvent((next: Phase) => {
    localStorage.removeItem(storageKey);
    setPhase(next);
  });

  useEffect(() => {
    const removed = () => leaveFor('removed');
    const closed = () => leaveFor('closed');
    socket.on('player:state', setGame);
    socket.on('host:here', setIsHostHere);
    socket.on('player:removed', removed);
    socket.on('game:closed', closed);
    return () => {
      socket.off('player:state', setGame);
      socket.off('host:here', setIsHostHere);
      socket.off('player:removed', removed);
      socket.off('game:closed', closed);
    };
  }, []);

  const keepAnswer = (index: number, mine: Answer) =>
    // The next screen may have come before the answer to this request.
    setGame((current) =>
      current.phase === 'question' && current.index === index
        ? { ...current, mine }
        : current,
    );

  const next = (from: PlayerState) =>
    // If the answer gets lost, the button is still there to press again.
    askSeated('player:next', {
      phase: from.phase,
      index: 'index' in from ? from.index : 0,
    }).catch(() => undefined);

  const join = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      setError('');
      try {
        const result = await ask('player:join', { code, name });
        if (!result.ok) {
          setError(FAILURES[result.error]);
          return;
        }
        localStorage.setItem(storageKey, result.key);
        setName(result.name);
        setGame(result.state);
        setIsHostHere(result.isHostHere);
        setPhase('joined');
        if (isDemo) await next(result.state);
      } catch {
        setError(FAILURES.offline);
      }
    });
  };

  const leave = () => {
    socket.emit('player:leave', () => undefined);
    localStorage.removeItem(storageKey);
    setPhase('form');
  };

  const trouble = !isOnline
    ? 'Зв’язок зник. Повертаю тебе в гру…'
    : !isHostHere && !isDemo
      ? 'Ведучий не на зв’язку. Не закривай сторінку: гра чекає на нього.'
      : '';

  if (phase === 'loading') {
    return (
      <p role="status" className="py-20 text-lg text-mist">
        З’єднуюся з грою…
      </p>
    );
  }

  if (phase === 'closed' || phase === 'removed') {
    return (
      <section className="w-full max-w-md card p-6 text-center sm:p-9">
        <h1 className="text-2xl font-bold">
          {phase === 'closed' ? 'Гру закінчено' : 'Ведучий прибрав тебе з гри'}
        </h1>
        {phase === 'closed' ? (
          <Link href="/play" className="mt-7 btn-main">
            Увійти в іншу гру
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setPhase('form')}
            className="mt-7 btn-main"
          >
            Увійти з іншим ім’ям
          </button>
        )}
      </section>
    );
  }

  if (phase === 'joined' && game.phase !== 'lobby') {
    return (
      <div className="flex w-full flex-col items-center">
        {trouble && game.phase !== 'finished' && (
          <p
            role="status"
            className="mb-5 w-full max-w-md rounded-xl bg-accent px-4 py-3 text-ink"
          >
            {trouble}
          </p>
        )}
        {game.phase === 'question' && (
          <PlayerQuestion
            key={game.index}
            state={game}
            onAnswered={keepAnswer}
          />
        )}
        {game.phase === 'reveal' && (
          <PlayerReveal
            state={game}
            onNext={isDemo ? () => void next(game) : undefined}
          />
        )}
        {game.phase === 'finished' && (
          <PlayerFinal
            score={game.score}
            review={game.review}
            name={name}
            isDemo={isDemo}
          />
        )}
      </div>
    );
  }

  if (phase === 'joined') {
    return (
      <section className="flex w-full max-w-md flex-col items-center text-center">
        <Chip stake="think" className="size-28 animate-deal" />
        <h1 className="mt-6 text-3xl font-bold wrap-anywhere">{name}</h1>
        <p role="status" className="mt-3 text-lg text-mist">
          {trouble ||
            (isDemo
              ? 'Суперники вже тут: шість ботів.'
              : 'Тебе вже видно на екрані ведучого. Чекаємо на початок.')}
        </p>
        {isDemo && (
          <button
            type="button"
            onClick={() => void next(game)}
            className="mt-8 btn-main min-h-14 px-8 text-lg"
          >
            Почати гру
          </button>
        )}
        <button type="button" onClick={leave} className="mt-10 btn-line">
          Вийти або змінити ім’я
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={join} className="w-full max-w-md card p-6 sm:p-9">
      <h1 className="text-2xl font-bold wrap-anywhere sm:text-3xl">{title}</h1>
      {isDemo && (
        <p className="mt-3">
          Ти граєш проти шести ботів. Відповідай і став на свою впевненість.
        </p>
      )}
      <label className="mt-6 block">
        <span className="font-semibold">Як тебе звати?</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          autoFocus
          maxLength={LIMITS.playerName}
          autoComplete="nickname"
          enterKeyHint="go"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'name-error' : undefined}
          className="mt-2 field text-xl font-semibold"
        />
      </label>
      {error && (
        <p id="name-error" role="alert" className="mt-3 font-medium">
          {error}
        </p>
      )}
      <button
        disabled={isPending}
        className="mt-6 btn-main min-h-14 w-full text-lg"
      >
        {isPending ? 'Заходжу…' : isDemo ? 'Почати гру' : 'Увійти в гру'}
      </button>
    </form>
  );
}
