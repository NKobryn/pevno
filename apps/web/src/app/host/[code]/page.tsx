import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HostLobby } from '@/components/live/host-lobby';
import { QrCode } from '@/components/live/qr-code';
import { getHostedGame } from '@/lib/game';
import { UNTITLED } from '@/lib/quiz';
import { requireUser } from '@/lib/session';
import { siteUrl } from '@/lib/site-url';

export const metadata: Metadata = { title: 'Кімната гри' };

export default async function HostPage({ params }: PageProps<'/host/[code]'>) {
  const { code } = await params;
  const { token } = await requireUser(`/host/${code}`);
  const game = await getHostedGame(code, token);
  if (!game) notFound();
  const url = siteUrl(`/play/${code}`);

  return (
    <HostLobby
      code={code}
      hostKey={game.hostKey}
      title={game.title || UNTITLED}
      questionCount={game.questionCount}
      address={siteUrl('/play').href.replace(/^https?:\/\//, '')}
      isLocal={url.hostname === 'localhost'}
      qr={<QrCode value={url.href} className="w-full rounded-2xl" />}
    />
  );
}
