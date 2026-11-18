import { NextResponse } from 'next/server';
import { getUser } from '@/lib/session';
import { signSession } from '@/lib/auth';
import { authUrl, gmailConfigured } from '@/lib/gmail';
export async function GET(req: Request) {
  const u = await getUser(); if (!u) return NextResponse.redirect(new URL('/login', req.url));
  if (!gmailConfigured()) return NextResponse.redirect(new URL('/settings?error=Google+credentials+not+configured', req.url));
  return NextResponse.redirect(authUrl(signSession(u.id, 10 * 60_000)));
}
