'use server';

import { redirect } from 'next/navigation';
import { HOME } from '@/lib/account';
import { api } from '@/lib/api';
import type { SignedIn } from '@/lib/account';
import { getToken, getUser, requireUser, startSession } from '@/lib/session';

export async function startGame(quizId: string) {
  const { token } = await requireUser(HOME);
  const { code } = await api<{ code: string }>('/games', {
    method: 'POST',
    body: { quizId },
    token,
  });
  redirect(`/host/${code}`);
}

/** A game with bots. Needs no account: a stranger becomes a guest. */
export async function startDemo() {
  let token = (await getUser()) ? await getToken() : undefined;
  if (!token) {
    const session = await api<SignedIn>('/auth/guest', { method: 'POST' });
    await startSession(session);
    token = session.token;
  }
  const { code } = await api<{ code: string }>('/games/demo', {
    method: 'POST',
    token,
  });
  redirect(`/host/${code}`);
}
