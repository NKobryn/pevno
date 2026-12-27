'use server';

import { redirect } from 'next/navigation';
import { HOME } from '@/lib/account';
import { api } from '@/lib/api';
import { requireUser } from '@/lib/session';

export async function startGame(quizId: string) {
  const { token } = await requireUser(HOME);
  const { code } = await api<{ code: string }>('/games', {
    method: 'POST',
    body: { quizId },
    token,
  });
  redirect(`/host/${code}`);
}
