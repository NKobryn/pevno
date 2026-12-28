'use client';

import type { HostState, LobbyPlayer } from '@pevno/contract';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HOME } from '@/lib/account';
import { ask, askSeated, socket } from '@/lib/socket';
import { useLive } from '@/lib/use-live';
import { Logo } from '../logo';
import { GroupReport } from '../results/group-report';
import { FallingChips } from './falling-chips';
import { HostLobby, type LobbyInfo } from './host-lobby';
import { HostQuestion } from './host-question';
import { HostReveal } from './host-reveal';
import { Podium, PODIUM_TIME } from './podium';

/** Keeps the host connected and shows the screen the server asks for. */
export function HostGame({
  hostKey,
  ...info
}: LobbyInfo & { hostKey: string }) {
  const { code, title } = info;
  const router = useRouter();
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [state, setState] = useState<HostState>();
  const [isOver, setIsOver] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  const isOnline = useLive(async () => {
    const result = await ask('host:open', { code, key: hostKey });
    if (result.ok) {
      setPlayers(result.players);
      setState(result.state);
    } else {
      setIsOver(true);
    }
  });

  useEffect(() => {
    const close = () => setIsOver(true);
    socket.on('lobby:players', setPlayers);
    socket.on('host:state', setState);
    socket.on('game:closed', close);
    return () => {
      socket.off('lobby:players', setPlayers);
      socket.off('host:state', setState);
      socket.off('game:closed', close);
    };
  }, []);

  const next = () => {
    if (!state) return;
    const index = 'index' in state ? state.index : 0;
    // If the answer gets lost, the button is still there to press again.
    askSeated('host:next', { phase: state.phase, index }).catch(
      () => undefined,
    );
  };

  const finish = async () => {
    const wouldInterrupt = players.length > 0 && state?.phase !== 'finished';
    if (wouldInterrupt && !isAsking) {
      setIsAsking(true);
      return;
    }
    // An abandoned game disappears by itself.
    await askSeated('host:close').catch(() => undefined);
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
          {isAsking ? (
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
          ) : (
            <p role="status" className="text-mist">
              {isOnline ? '' : 'З’єднуюся з ігровим сервером…'}
            </p>
          )}
          <button type="button" onClick={finish} className="btn-line">
            Закінчити
          </button>
        </div>
      </header>

      <main className="container-page pb-16">
        {(!state || state.phase === 'lobby') && (
          <HostLobby
            info={info}
            players={players}
            isOnline={isOnline}
            onStart={next}
          />
        )}
        {state?.phase === 'question' && (
          <HostQuestion
            key={state.index}
            state={state}
            playerCount={players.length}
            onNext={next}
          />
        )}
        {state?.phase === 'reveal' && (
          <HostReveal state={state} onNext={next} />
        )}
        {state?.phase === 'finished' && (
          <>
            <h1 className="text-3xl font-bold wrap-anywhere sm:text-5xl">
              Підсумки: {title}
            </h1>
            <div className="mt-10 mb-16">
              <Podium standings={state.standings} />
            </div>
            <GroupReport report={state} />
            <FallingChips after={PODIUM_TIME} />
          </>
        )}
      </main>
    </>
  );
}
