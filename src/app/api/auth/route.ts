import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyPassword, signSession } from '@/lib/auth';
import { isValidEmail, normalizeEmail } from '@/lib/validation';
export async function POST(req: Request) {
  const back = (p: string) => NextResponse.redirect(new URL(p, req.url), 303);
  try {
    const f = await req.formData(); const mode = String(f.get('mode'));
    if (mode === 'logout') { const r = back('/login'); r.cookies.delete('sv'); return r; }
    const email = normalizeEmail(String(f.get('email') ?? '')), pw = String(f.get('password') ?? '');
    if (!isValidEmail(email) || pw.length < 8) return back('/login?error=Valid+email+and+8%2B+char+password+required');
    let user = await prisma.user.findUnique({ where: { email } });
    if (mode === 'signup') {
      if (user) return back('/login?error=Account+exists');
      user = await prisma.user.create({ data: { email, passwordHash: hashPassword(pw) } });
    } else if (!user || !verifyPassword(pw, user.passwordHash)) return back('/login?error=Invalid+credentials');
    const r = back('/'); r.cookies.set('sv', signSession(user.id), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });
    return r;
  } catch (e) {
    console.error('Auth error:', e);
    return back('/login?error=' + encodeURIComponent((e as Error).message || 'Authentication service error'));
  }
}
