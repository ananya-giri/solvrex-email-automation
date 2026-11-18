import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import Controls from '@/components/Controls';
export const dynamic = 'force-dynamic';
export default async function Dashboard() {
  const u = await requireUser();
  const [groups, camps, docs]: [any[], any[], number] = await Promise.all([
    prisma.emailJob.groupBy({ by: ['status'], where: { campaign: { userId: u.id } }, _count: true }),
    prisma.campaign.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 20, include: { _count: { select: { jobs: true } } } }),
    prisma.document.count({ where: { campaign: { userId: u.id } } })]);
  const n = (s: string[]) => groups.filter(g => s.includes(g.status)).reduce((a, g) => a + g._count, 0);
  const stats = [['Processed', n(['SENT', 'FAILED', 'SKIPPED'])], ['Sent', n(['SENT'])], ['Failed', n(['FAILED'])], ['Pending', n(['QUEUED', 'SENDING'])], ['Documents', docs]];
  return (<div className="space-y-6"><h1 className="text-2xl font-semibold">Dashboard</h1>
    <div className="grid grid-cols-5 gap-4">{stats.map(([k, v]) => <div key={k as string} className="rounded bg-white p-4 shadow"><div className="text-sm text-slate-500">{k}</div><div className="text-2xl">{v}</div></div>)}</div>
    <div className="rounded bg-white p-4 shadow"><h2 className="mb-2 font-medium">Campaigns</h2>
      {camps.length === 0 ? <p className="text-slate-500">No campaigns yet. <Link className="underline" href="/campaigns/new">Create one</Link>.</p> :
      <table className="w-full text-left text-sm"><thead><tr><th>Name</th><th>Status</th><th>Emails</th><th>Created</th><th>Actions</th></tr></thead><tbody>
        {camps.map(c => <tr key={c.id} className="border-t"><td className="py-2"><Link className="underline" href={`/campaigns/${c.id}`}>{c.name}</Link></td><td>{c.status}</td><td>{c._count.jobs}</td><td>{c.createdAt.toISOString().slice(0, 10)}</td><td><Controls id={c.id} status={c.status}/></td></tr>)}
      </tbody></table>}</div></div>);
}
