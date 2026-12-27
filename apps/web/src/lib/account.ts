export const PROVIDER_NAMES = { google: 'Google', github: 'GitHub' } as const;
export type ProviderId = keyof typeof PROVIDER_NAMES;

export interface User {
  id: string;
  name: string;
  isGuest: boolean;
}

export interface SignedIn {
  token: string;
  expiresAt: string;
  user: User;
}

export const HOME = '/quizzes';

/** Only a path of this site: a link must not lead people elsewhere. */
export function safePath(path: string | null | undefined): string {
  if (!path?.startsWith('/')) return HOME;
  const url = new URL(path, 'http://site');
  return url.origin === 'http://site' ? url.pathname + url.search : HOME;
}

export const loginHref = (next: string) =>
  `/login?next=${encodeURIComponent(next)}`;
