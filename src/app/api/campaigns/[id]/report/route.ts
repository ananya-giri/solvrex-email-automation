import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/session';
import { toCsv, toXlsx, type ReportRow } from '@/lib/reports';
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const user = await getUser();
  const c = user && await prisma.campaign.findUnique({ where: { id: params.id } });
  if (!user || !c || c.userId !== user.id) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const [jobs, recs]: [any[], any[]] = await Promise.all([prisma.emailJob.findMany({ where: { campaignId: c.id } }), prisma.recipient.findMany({ where: { campaignId: c.id } })]);
  const names = Object.fromEntries(recs.map(r => [r.id, r.name]));
  const rows: ReportRow[] = jobs.map(j => ({ name: names[j.recipientId] ?? '', email: j.to, document: j.filename, subject: j.subject,
    status: j.status, timestamp: j.updatedAt.toISOString(), error: j.error ?? '' }));
  if (new URL(req.url).searchParams.get('format') === 'xlsx')
    return new NextResponse(new Uint8Array(await toXlsx(rows)), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="report.xlsx"' } });
  return new NextResponse(toCsv(rows), { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="report.csv"' } });
}
