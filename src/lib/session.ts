import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { prisma } from './prisma';
import { verifySession } from './auth';

/**
 * Request-level cached session lookup.
 * React's `cache()` deduplicates calls within a single RSC render tree,
 * so layout.tsx + page.tsx both calling getUser() only hits the DB once.
 */
export const getUser = cache(async (): Promise<{ id: string; email: string } | null> => {
  const t = cookies().get('sv')?.value;
  if (!t) return null;
  const id = verifySession(t);
  if (!id) return null;
  return prisma.user.findUnique({ where: { id }, select: { id: true, email: true } });
});

export async function requireUser() {
  const u = await getUser();
  if (!u) redirect('/login');
  return u;
}
