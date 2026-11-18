import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { decrypt } from '@/lib/crypto';
export async function POST(req: Request) {
  const u = await getUser(); if (!u) return NextResponse.redirect(new URL('/login', req.url), 303);
  const accts: { encryptedRefreshToken: string }[] = await prisma.connectedEmailAccount.findMany({ where: { userId: u.id } });
  for (const a of accts) { // best-effort revoke at Google
    try { await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: decrypt(a.encryptedRefreshToken) }) }); } catch { /* ignore */ }
  }
  await prisma.connectedEmailAccount.deleteMany({ where: { userId: u.id } });
  return NextResponse.redirect(new URL('/settings', req.url), 303);
}
