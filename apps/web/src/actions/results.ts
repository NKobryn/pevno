'use server';

import { redirect } from 'next/navigation';
import { HOME } from '@/lib/account';
import { api, ApiError } from '@/lib/api';
import { requireUser } from '@/lib/session';

export async function deleteResult(id: string) {
  const { token } = await requireUser(HOME);
  try {
    await api(`/results/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    });
  } catch (error) {
    // Already deleted in another tab.
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }
  redirect(HOME);
}
