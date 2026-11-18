import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const user = await getUser();
  const c = user && await prisma.campaign.findUnique({ where: { id: params.id } });
  if (!user || !c || c.userId !== user.id) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const [jobs, recs]: [any[], any[]] = await Promise.all([prisma.emailJob.findMany({ where: { campaignId: c.id }, orderBy: { to: 'asc' } }), prisma.recipient.findMany({ where: { campaignId: c.id } })]);
  const names = Object.fromEntries(recs.map(r => [r.id, r.name])); const counts: Record<string, number> = {};
  jobs.forEach(j => { counts[j.status] = (counts[j.status] ?? 0) + 1; });
  return NextResponse.json({ status: c.status, counts, total: jobs.length, mode: process.env.MAIL_MODE ?? 'mock',
    jobs: jobs.map(j => ({ id: j.id, name: names[j.recipientId] ?? '', email: j.to, document: j.filename, status: j.status, attempts: j.attempts, error: j.error })) });
}
