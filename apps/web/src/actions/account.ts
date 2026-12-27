'use server';

import { redirect } from 'next/navigation';
import { safePath, type SignedIn } from '@/lib/account';
import { api, ApiError } from '@/lib/api';
import { endSession, getToken, getUser, startSession } from '@/lib/session';

export async function enterAsGuest(formData: FormData) {
  // A second click must not replace a guest who already has quizzes.
  if (!(await getUser())) {
    await startSession(await api<SignedIn>('/auth/guest', { method: 'POST' }));
  }
  redirect(safePath(String(formData.get('next') ?? '')));
}

export async function leave() {
  try {
    await api('/auth/logout', { method: 'POST', token: await getToken() });
  } catch (error) {
    // 401: the session is already over, which is what was asked for.
    if (!(error instanceof ApiError && error.status === 401)) throw error;
  }
  await endSession();
  redirect('/');
}
