import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PlayerRoom } from '@/components/live/player-room';
import { Logo } from '@/components/logo';
import { getGame } from '@/lib/game';
import { UNTITLED } from '@/lib/quiz';

export const metadata: Metadata = { title: 'Гра' };

export default async function GamePage({ params }: PageProps<'/play/[code]'>) {
  const { code } = await params;
  const game = await getGame(code);
  // The page with the code explains what is wrong and lets to correct it.
  if (!game) redirect(`/play?code=${encodeURIComponent(code)}`);

  return (
    <>
      <header className="container-page py-6">
        <Logo />
      </header>
      <main className="container-page flex justify-center pt-4 pb-20 sm:pt-12">
        <PlayerRoom
          key={code}
          code={code}
          title={game.title || UNTITLED}
          isDemo={game.isDemo}
        />
      </main>
    </>
  );
}
