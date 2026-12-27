import { type NextRequest, NextResponse } from 'next/server';
import type { SignedIn } from '@/lib/account';
import { api } from '@/lib/api';
import { callbackUrl, finishAttempt } from '@/lib/oauth';
import { siteUrl } from '@/lib/site-url';
import { getToken, startSession } from '@/lib/session';

/** The service brings the visitor back here with a code or a refusal. */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<'/auth/[provider]/callback'>,
) {
  const { provider } = await params;
  const query = request.nextUrl.searchParams;
  const attempt = await finishAttempt(provider, query.get('state'));

  const fail = (error: 'cancelled' | 'failed') => {
    const url = siteUrl('/login');
    url.searchParams.set('error', error);
    if (attempt) url.searchParams.set('next', attempt.next);
    return NextResponse.redirect(url);
  };

  const code = query.get('code');
  if (!attempt) return fail('failed');
  if (!code) return fail(query.has('error') ? 'cancelled' : 'failed');

  try {
    const session = await api<SignedIn>(`/auth/oauth/${attempt.provider}`, {
      method: 'POST',
      body: {
        code,
        redirectUri: callbackUrl(attempt.provider),
        codeVerifier: attempt.verifier,
      },
      token: await getToken(), // a guest keeps their quizzes
    });
    await startSession(session);
    return NextResponse.redirect(siteUrl(attempt.next));
  } catch (error) {
    console.error(`Could not sign in with ${attempt.provider}`, error);
    return fail('failed');
  }
}
