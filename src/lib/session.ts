import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from './prisma';
import { verifySession } from './auth';
export async function getUser(): Promise<{ id: string; email: string } | null> {
  const t = cookies().get('sv')?.value; if (!t) return null;
  const id = verifySession(t); if (!id) return null;
  return prisma.user.findUnique({ where: { id }, select: { id: true, email: true } });
}
export async function requireUser() { const u = await getUser(); if (!u) redirect('/login'); return u; }
