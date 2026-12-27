import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Editor } from '@/components/editor/editor';
import { api, ApiError } from '@/lib/api';
import type { QuizDraft } from '@/lib/quiz';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Редактор' };

export default async function QuizPage({ params }: PageProps<'/quizzes/[id]'>) {
  const { id } = await params;
  const { token } = await requireUser(`/quizzes/${id}`);
  const quiz = await api<QuizDraft & { version: number }>(
    `/quizzes/${encodeURIComponent(id)}`,
    { token },
  ).catch((error: unknown) => {
    // 400: the address is not even an id.
    if (error instanceof ApiError && [400, 404].includes(error.status)) {
      notFound();
    }
    throw error;
  });
  return <Editor key={id} id={id} quiz={quiz} />;
}
