'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
const BTN: Record<string, string[]> = { APPROVED: ['start', 'cancel'], RUNNING: ['pause', 'cancel'], PAUSED: ['resume', 'cancel'] };
export default function Controls({ id, status }: { id: string; status: string }) {
  const r = useRouter(); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function go(action: string) {
    if (action === 'cancel' && !confirm('Cancel all pending emails?')) return;
    setBusy(true); setErr('');
    const res = await fetch(`/api/campaigns/${id}/control`, { method: 'POST', body: JSON.stringify({ action }) });
    if (!res.ok) setErr((await res.json()).error); setBusy(false); r.refresh();
  }
  return (<span className="space-x-2">{(BTN[status] ?? []).map(a => <button key={a} disabled={busy} onClick={() => go(a)} className="rounded border px-2 py-1 text-sm capitalize disabled:opacity-50">{a}</button>)}
    <a className="text-sm underline" href={`/api/campaigns/${id}/report?format=csv`}>CSV</a> <a className="text-sm underline" href={`/api/campaigns/${id}/report?format=xlsx`}>Excel</a>
    {err && <span className="text-sm text-red-600">{err}</span>}</span>);
}
