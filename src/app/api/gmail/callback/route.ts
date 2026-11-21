import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { verifySession } from '@/lib/auth';
import { exchangeCode, emailFromIdToken, encrypt } from '@/lib/gmail';
export async function GET(req: Request) {
  const back = (m: string) => NextResponse.redirect(new URL(`/settings?${m}`, req.url));
  const u = await getUser(); if (!u) return NextResponse.redirect(new URL('/login', req.url));
  const q = new URL(req.url).searchParams;
  if (q.get('error') || !q.get('code')) return back('error=Google+authorization+denied');
  if (verifySession(q.get('state') ?? '') !== u.id) return back('error=Invalid+OAuth+state'); // CSRF protection
  try {
    const t = await exchangeCode(q.get('code')!);
    if (!t.refresh_token) return back('error=Google+returned+no+refresh+token');
    const grantedScope = q.get('scope') ?? '';
    if (!grantedScope.includes('gmail')) {
      return back('error=Please+reconnect+and+make+sure+to+check+the+Gmail+permission+checkboxes+on+Google+sign-in+screen');
    }
    const emailAddress = emailFromIdToken(t.id_token), enc = encrypt(t.refresh_token);
    await prisma.connectedEmailAccount.deleteMany({ where: { userId: u.id, NOT: { emailAddress } } });
    await prisma.connectedEmailAccount.upsert({ where: { userId_emailAddress: { userId: u.id, emailAddress } },
      update: { encryptedRefreshToken: enc }, create: { userId: u.id, emailAddress, encryptedRefreshToken: enc } });
    return back('connected=1');
  } catch (e) { return back('error=' + encodeURIComponent((e as Error).message)); }
}
