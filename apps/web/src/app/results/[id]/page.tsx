import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { deleteResult } from '@/actions/results';
import { DeleteButton } from '@/components/delete-button';
import { GroupReport } from '@/components/results/group-report';
import { HOME } from '@/lib/account';
import { dateTime } from '@/lib/dates';
import { playersCount } from '@/lib/plural';
import { UNTITLED } from '@/lib/quiz';
import { getResult } from '@/lib/results';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Результати гри' };

export default async function ResultPage({
  params,
}: PageProps<'/results/[id]'>) {
  const { id } = await params;
  const { token } = await requireUser(`/results/${encodeURIComponent(id)}`);
  const result = await getResult(id, token);
  if (!result) notFound();
  const title = result.title || UNTITLED;

  return (
    <main className="container-page pt-6 pb-20">
      <div className="flex items-center justify-between gap-4">
        <Link
          href={HOME}
          className="inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
          Мої вікторини
        </Link>
        <DeleteButton
          label={`Видалити результати «${title}»`}
          action={deleteResult.bind(null, id)}
          onFelt
        />
      </div>
      <h1 className="mt-8 text-3xl font-bold wrap-anywhere sm:text-5xl">
        {title}
      </h1>
      <p className="mt-3 mb-12 text-lg text-mist">
        <time dateTime={result.finishedAt}>
          {dateTime.format(new Date(result.finishedAt))}
        </time>
        , {playersCount(result.playerCount)}
      </p>
      <GroupReport report={result.report} />
    </main>
  );
}
