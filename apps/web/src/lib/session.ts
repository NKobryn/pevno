import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { loginHref, type SignedIn, type User } from './account';
import { api, ApiError } from './api';

const COOKIE = 'pevno-session';

export async function getToken(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

/** Call from a Server Action or a route: pages cannot set cookies. */
export async function startSession({ token, expiresAt }: SignedIn) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // scripts on the page cannot read it
    sameSite: 'lax', // other sites cannot send forms with it
    // Hosting puts HTTPS in front of the app; localhost works without it.
    secure: (await headers()).get('x-forwarded-proto') === 'https',
    path: '/',
    expires: new Date(expiresAt),
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in user or guest, or null. One API call per request. */
export const getUser = cache(async (): Promise<User | null> => {
  const token = await getToken();
  if (!token) return null;
  try {
    return await api<User>('/me', { token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
});

/** Sends strangers to the sign-in page and back to `path` after it. */
export async function requireUser(
  path: string,
): Promise<{ user: User; token: string }> {
  const [user, token] = await Promise.all([getUser(), getToken()]);
  if (!user || !token) redirect(loginHref(path));
  return { user, token };
}
