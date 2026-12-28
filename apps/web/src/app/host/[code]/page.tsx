import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DemoStage } from '@/components/live/demo-stage';
import { HostGame } from '@/components/live/host-game';
import { QrCode } from '@/components/live/qr-code';
import { getHostedGame } from '@/lib/game';
import { UNTITLED } from '@/lib/quiz';
import { requireUser } from '@/lib/session';
import { siteUrl } from '@/lib/site-url';

export const metadata: Metadata = { title: 'Гра' };

export default async function HostPage({ params }: PageProps<'/host/[code]'>) {
  const { code } = await params;
  const { token } = await requireUser(`/host/${code}`);
  const game = await getHostedGame(code, token);
  if (!game) notFound();
  const url = siteUrl(`/play/${code}`);

  const host = (
    <HostGame
      code={code}
      hostKey={game.hostKey}
      title={game.title || UNTITLED}
      questionCount={game.questionCount}
      address={siteUrl('/play').href.replace(/^https?:\/\//, '')}
      isLocal={url.hostname === 'localhost' && !game.isDemo}
      qr={<QrCode value={url.href} className="w-full rounded-2xl" />}
    />
  );
  return game.isDemo ? <DemoStage code={code}>{host}</DemoStage> : host;
}
