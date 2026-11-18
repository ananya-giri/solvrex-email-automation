'use client';
import { useCallback, useEffect, useState } from 'react';
/* eslint-disable @typescript-eslint/no-explicit-any */
const COLOR: Record<string, string> = { SENT: 'text-green-700', FAILED: 'text-red-700', SKIPPED: 'text-slate-500', QUEUED: 'text-amber-700', SENDING: 'text-blue-700' };
export default function CampaignLive({ id, name }: { id: string; name: string }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { const r = await fetch(`/api/campaigns/${id}/status`); if (r.ok) setD(await r.json()); }, [id]);
  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  async function act(action: string) {
    const real = d?.mode === 'gmail';
    if (action === 'start' && !confirm(real ? `Send ${d.total} real emails from your connected Gmail account now?` : `Mock mode: ${d.total} emails will be SIMULATED (nothing is really sent). Continue?`)) return;
    if (action === 'cancel' && !confirm('Cancel all pending emails?')) return;
    setBusy(true); setErr(''); const r = await fetch(`/api/campaigns/${id}/control`, { method: 'POST', body: JSON.stringify({ action }) });
    if (!r.ok) setErr((await r.json()).error); setBusy(false); load();
  }
  if (!d) return <p>Loading…</p>;
  const c = d.counts; const done = (c.SENT ?? 0) + (c.FAILED ?? 0) + (c.SKIPPED ?? 0); const pct = d.total ? Math.round(done / d.total * 100) : 0;
  const B = (a: string, label: string, cls = 'border') => <button disabled={busy} onClick={() => act(a)} className={`rounded px-3 py-1 disabled:opacity-50 ${cls}`}>{label}</button>;
  return (<div className="space-y-4"><h1 className="text-2xl font-semibold">{name} <span className="text-base text-slate-500">({d.status})</span></h1>
    <p className={`rounded p-2 text-sm ${d.mode === 'gmail' ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'}`}>{d.mode === 'gmail' ? 'Gmail mode: emails are really sent from your connected account.' : 'MOCK mode: sending is simulated. No real email leaves this server.'}</p>
    {err && <p className="rounded bg-red-50 p-2 text-red-700">{err}</p>}
    <div className="flex flex-wrap items-center gap-2">
      {d.status === 'APPROVED' && B('start', 'Send All Emails', 'bg-green-700 text-white')}
      {d.status === 'RUNNING' && B('pause', 'Pause')}{d.status === 'PAUSED' && B('resume', 'Resume')}
      {['APPROVED', 'RUNNING', 'PAUSED'].includes(d.status) && B('cancel', 'Cancel pending')}
      {(c.FAILED ?? 0) > 0 && ['RUNNING', 'PAUSED', 'COMPLETED'].includes(d.status) && B('retry', `Retry ${c.FAILED} failed`)}
      <a className="underline" href={`/api/campaigns/${id}/report?format=csv`}>CSV report</a><a className="underline" href={`/api/campaigns/${id}/report?format=xlsx`}>Excel report</a></div>
    <div><div className="h-3 w-full rounded bg-slate-200"><div className="h-3 rounded bg-green-600" style={{ width: `${pct}%` }}/></div>
      <p className="mt-1 text-sm">{done}/{d.total} processed · Sent {c.SENT ?? 0} · Failed {c.FAILED ?? 0} · Pending {(c.QUEUED ?? 0) + (c.SENDING ?? 0)} · Skipped {c.SKIPPED ?? 0}</p></div>
    <table className="w-full rounded bg-white text-left text-sm shadow"><thead><tr><th className="p-2">Name</th><th>Email</th><th>Document</th><th>Status</th><th>Tries</th><th>Error</th></tr></thead><tbody>
      {d.jobs.map((j: any) => <tr key={j.id} className="border-t"><td className="p-2">{j.name}</td><td>{j.email}</td><td>{j.document}</td><td className={COLOR[j.status]}>{j.status}</td><td>{j.attempts}</td><td className="text-red-700">{j.error}</td></tr>)}</tbody></table></div>);
}
