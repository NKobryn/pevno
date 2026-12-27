import 'server-only';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { PROVIDER_NAMES, type ProviderId } from './account';
import { api } from './api';
import { siteUrl } from './site-url';

interface Provider {
  id: ProviderId;
  clientId: string;
  authorizeUrl: string;
  scope: string;
}

/** Only what is set up on the API: other buttons would lead nowhere. */
export function getProviders(): Promise<Provider[]> {
  return api<Provider[]>('/auth/providers');
}

const COOKIE = 'pevno-oauth';
const MAX_AGE = 10 * 60;

const attemptSchema = z.object({
  provider: z.enum(Object.keys(PROVIDER_NAMES) as [ProviderId]),
  state: z.string(),
  verifier: z.string(),
  next: z.string(),
});
type Attempt = z.infer<typeof attemptSchema>;

export const callbackUrl = (provider: ProviderId) =>
  siteUrl(`/auth/${provider}/callback`).href;

/** Remembers the attempt in this browser and returns where to send it. */
export async function startAttempt(
  provider: Provider,
  next: string,
): Promise<URL> {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const attempt: Attempt = {
    provider: provider.id,
    state,
    verifier,
    next,
  };
  (await cookies()).set(COOKIE, JSON.stringify(attempt), {
    httpOnly: true,
    sameSite: 'lax', // must come back with the visitor from another site
    secure: siteUrl('/').protocol === 'https:',
    path: '/auth',
    maxAge: MAX_AGE,
  });

  const url = new URL(provider.authorizeUrl);
  url.search = new URLSearchParams({
    client_id: provider.clientId,
    redirect_uri: callbackUrl(provider.id),
    response_type: 'code',
    scope: provider.scope,
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();
  return url;
}

/**
 * The attempt this answer belongs to, once. Null means that another site or
 * an old tab has made up the answer, so its code must not be used.
 */
export async function finishAttempt(
  provider: string,
  state: string | null,
): Promise<Attempt | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  store.delete({ name: COOKIE, path: '/auth' });
  let value: unknown;
  try {
    value = JSON.parse(raw ?? '');
  } catch {
    return null;
  }
  const { data } = attemptSchema.safeParse(value);
  return data && data.provider === provider && isSame(data.state, state ?? '')
    ? data
    : null;
}

function isSame(a: string, b: string): boolean {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
}
