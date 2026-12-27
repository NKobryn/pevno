'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { HOME } from '@/lib/account';
import { api, ApiError } from '@/lib/api';
import type { SaveResult } from '@/lib/autosaver';
import type { QuizDraft } from '@/lib/quiz';
import { getToken, requireUser } from '@/lib/session';

// The API checks every body and that the quiz belongs to this person.

export async function createQuiz(formData: FormData) {
  const { token } = await requireUser(HOME);
  const { id } = await api<{ id: string }>('/quizzes', {
    method: 'POST',
    body: { sample: formData.has('sample') },
    token,
  });
  redirect(`/quizzes/${id}`);
}

export async function deleteQuiz(id: string) {
  const { token } = await requireUser(HOME);
  try {
    await api(`/quizzes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    });
  } catch (error) {
    // Already deleted in another tab.
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }
  revalidatePath(HOME);
}

export async function saveQuiz(
  id: string,
  version: number,
  draft: QuizDraft,
): Promise<SaveResult> {
  try {
    const result = await api<{ version: number }>(
      `/quizzes/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: { version, ...draft },
        token: await getToken(),
      },
    );
    revalidatePath(HOME); // the list shows the title and the count
    return result;
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 0;
    if (status === 401) return { error: 'signed-out' };
    if (status === 409 || status === 404) return { error: 'conflict' };
    console.error('Could not save the quiz', error);
    return { error: 'failed' };
  }
}

/** Takes a picture that the browser has already made small. */
export async function uploadImage(
  formData: FormData,
): Promise<{ id: string } | null> {
  const file = formData.get('image');
  if (!(file instanceof File)) return null;
  try {
    return await api<{ id: string }>('/images', {
      method: 'POST',
      body: file,
      token: await getToken(),
    });
  } catch (error) {
    console.error('Could not save the picture', error);
    return null;
  }
}
