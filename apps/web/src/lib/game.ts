import 'server-only';
import { api, ApiError } from './api';

const isMissing = (error: unknown) =>
  // 400: it does not even look like a code.
  error instanceof ApiError && [400, 404].includes(error.status);

async function orNull<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

/** What a player sees before joining; null when there is no such game. */
export const getGame = (code: string) =>
  orNull(api<{ title: string }>(`/games/${encodeURIComponent(code)}`));

export const getHostedGame = (code: string, token: string) =>
  orNull(
    api<{ title: string; hostKey: string; questionCount: number }>(
      `/games/${encodeURIComponent(code)}/host`,
      { token },
    ),
  );
