import { type NextRequest, NextResponse } from 'next/server';
import { safePath } from '@/lib/account';
import { getProviders, startAttempt } from '@/lib/oauth';
import { siteUrl } from '@/lib/site-url';

/** "Continue with…": sends the visitor to the service. */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<'/auth/[provider]'>,
) {
  const { provider: id } = await params;
  const provider = (await getProviders()).find((item) => item.id === id);
  if (!provider) return NextResponse.redirect(siteUrl('/login'));
  const next = safePath(request.nextUrl.searchParams.get('next'));
  return NextResponse.redirect(await startAttempt(provider, next));
}
