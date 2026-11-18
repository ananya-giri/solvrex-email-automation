'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { DEFAULT_TEMPLATE, render } from '@/lib/templates';
/* eslint-disable @typescript-eslint/no-explicit-any */
export default function NewCampaign() {
  const r = useRouter();
  const [sheet, setSheet] = useState<File | null>(null); const [docs, setDocs] = useState<File[]>([]); const [zip, setZip] = useState<File | null>(null);
  const [a, setA] = useState<any>(null); const [mapping, setMapping] = useState<Record<string, string>>({});
  const [name, setName] = useState(''); const [subject, setSubject] = useState(DEFAULT_TEMPLATE.subject); const [body, setBody] = useState(DEFAULT_TEMPLATE.body);
  const [shared, setShared] = useState<string[]>([]); const [ok, setOk] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function analyze(m?: Record<string, string>) {
    if (!sheet) return setErr('Choose a spreadsheet'); setBusy(true); setErr('');
    const f = new FormData(); f.set('sheet', sheet); f.set('files', JSON.stringify(docs.map(d => d.name))); if (zip) f.set('zip', zip); if (m) f.set('mapping', JSON.stringify(m));
    const res = await fetch('/api/campaigns/preview', { method: 'POST', body: f }); const j = await res.json(); setBusy(false);
    if (!res.ok) return setErr(j.error); setA(j); setMapping(j.mapping);
  }
  async function create() {
    if (!sheet) return; setBusy(true); setErr('');
    const f = new FormData(); f.set('sheet', sheet); docs.forEach(d => f.append('docs', d)); if (zip) f.set('zip', zip); f.set('mapping', JSON.stringify(mapping));
    f.set('name', name); f.set('subject', subject); f.set('body', body); f.set('confirmedShared', JSON.stringify(shared)); f.set('approved', 'true');
    const res = await fetch('/api/campaigns', { method: 'POST', body: f }); const j = await res.json(); setBusy(false);
    if (!res.ok) return setErr(j.error); r.push('/campaigns/' + j.id);
  }
  const matches: any[] = a?.matches ?? []; const sharedW = matches.filter(m => m.status === 'SHARED_WARNING');
  const tplErr = (() => { try { const v = { name: '', document: '', sender: '' }; render(subject, v); render(body, v); return ''; } catch (e) { return (e as Error).message; } })();
  const preview = (i: number) => { const row = a.rows[i], m = matches[i];
    try { const v = { name: row.name, document: m?.filename ?? '(no document)', sender: 'your connected Gmail address' };
      return `To: ${row.email}\nSubject: ${render(subject, v)}\nAttachment: ${v.document}\n\n${render(body, v)}`; } catch (e) { return (e as Error).message; } };
  const blocked = !!tplErr || !subject.trim() || !body.trim() || !a || a.needsMapping || a.issues.length > 0 || matches.some(m => m.status === 'MISSING' || m.status === 'AMBIGUOUS') || sharedW.some(m => !shared.includes(m.recipientEmail));
  return (<div className="max-w-4xl space-y-5"><h1 className="text-2xl font-semibold">New Campaign</h1>
    {err && <p className="rounded bg-red-50 p-2 text-red-700">{err}</p>}
    <div className="space-y-3 rounded bg-white p-4 shadow">
      <h2 className="font-medium">Compose email</h2>
      <label className="block text-sm font-medium">Email subject
        <input aria-label="Email subject" value={subject} onChange={e => setSubject(e.target.value)} placeholder="Enter a subject" className="mt-1 w-full rounded border p-2"/>
      </label>
      <label className="block text-sm font-medium">Email message
        <textarea aria-label="Email message" value={body} onChange={e => setBody(e.target.value)} rows={8} placeholder="Write the email message here…" className="mt-1 w-full rounded border p-2"/>
      </label>
      <div className="flex flex-wrap gap-2 text-xs"><span className="text-slate-600">Insert placeholder:</span>{['name', 'document', 'sender'].map(p => <button key={p} type="button" onClick={() => setBody(body + `{{${p}}}`)} className="rounded border px-2 py-1">+ {`{{${p}}}`}</button>)}</div>
      <p className="text-xs text-slate-500">The same subject and message will be used for every recipient; placeholders are personalized per recipient.</p>
      {tplErr && <p className="text-sm text-red-700">{tplErr}</p>}
    </div>
    <input placeholder="Campaign name" value={name} onChange={e => setName(e.target.value)} className="w-full rounded border p-2"/>
    <div className="grid grid-cols-2 gap-4 rounded bg-white p-4 shadow">
      <label className="text-sm">Spreadsheet (.xlsx/.csv)<input type="file" accept=".xlsx,.csv" onChange={e => { setSheet(e.target.files?.[0] ?? null); setA(null); }} className="block"/></label>
      <label className="text-sm">Documents (.pdf/.docx)<input type="file" multiple accept=".pdf,.docx" onChange={e => { setDocs([...(e.target.files ?? [])]); setA(null); }} className="block"/><span>{docs.length} files</span></label>
      <label className="text-sm">…or one ZIP of documents<input type="file" accept=".zip" onChange={e => { setZip(e.target.files?.[0] ?? null); setA(null); }} className="block"/></label>
      <button disabled={busy} onClick={() => analyze()} className="rounded bg-slate-900 p-2 text-white disabled:opacity-50">{busy ? 'Working…' : 'Match Documents'}</button></div>
    {a && <div className="space-y-3 rounded bg-white p-4 shadow"><h2 className="font-medium">Column mapping</h2>
      <div className="flex flex-wrap gap-3">{['name', 'email', 'documentRef'].map(f => <label key={f} className="text-sm">{f}
        <select value={mapping[f] ?? ''} onChange={e => setMapping({ ...mapping, [f]: e.target.value })} className="block rounded border p-1"><option value="">—</option>{a.sheet.headers.map((h: string) => <option key={h}>{h}</option>)}</select></label>)}
        <button onClick={() => analyze(mapping)} className="self-end rounded border px-2 py-1 text-sm">Apply mapping</button></div>
      {a.zipRejected?.length > 0 && <ul className="rounded bg-amber-50 p-2 text-sm text-amber-800"><li className="font-medium">Skipped ZIP entries:</li>{a.zipRejected.map((z: any, k: number) => <li key={k}>{z.name}: {z.reason}</li>)}</ul>}
      {a.needsMapping ? <p className="text-amber-700">Map Name, Email and Document columns before matching.</p> : <>
        {a.issues.length > 0 && <ul className="rounded bg-red-50 p-2 text-sm text-red-700">{a.issues.map((i: any, k: number) => <li key={k}>Row {i.row}: {i.type} {i.email}</li>)}</ul>}
        <table className="w-full text-sm"><thead><tr className="text-left"><th>Recipient</th><th>Email</th><th>Matched document</th><th>Status</th></tr></thead><tbody>
          {a.rows.map((row: any, i: number) => { const m = matches[i]; return <tr key={i} className="border-t"><td>{row.name}</td><td>{row.email}</td><td>{m.filename ?? row.documentRef}</td>
            <td className={m.status === 'MATCHED' ? 'text-green-700' : 'text-red-700'}>{m.status}{m.status === 'SHARED_WARNING' && <label className="ml-2"><input type="checkbox" checked={shared.includes(m.recipientEmail)} onChange={e => setShared(e.target.checked ? [...shared, m.recipientEmail] : shared.filter(x => x !== m.recipientEmail))}/> confirm shared</label>}</td></tr>; })}
        </tbody></table></>}</div>}
        {a && !a.needsMapping && a.rows.length > 0 && <div className="space-y-3 rounded bg-white p-4 shadow">
      <h2 className="font-medium">Email previews</h2>
      {a.rows.map((row: any, i: number) => <details key={`${row.email}-${i}`} className="rounded border p-3" open={i === 0}>
        <summary className="cursor-pointer text-sm font-medium">{row.name} — {row.email} · {matches[i]?.filename ?? 'No matched document'}</summary>
        <pre className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-3 font-sans text-sm">{preview(i)}</pre>
      </details>)}
    </div>}
    {a && !a.needsMapping && <div className="space-y-2 rounded bg-white p-4 shadow">
      <label className="block text-sm"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)}/> I reviewed every recipient–document mapping and email preview. I confirm recipients are authorized and opt-outs are respected.</label>
      <button disabled={blocked || !ok || busy} onClick={create} className="rounded bg-green-700 p-2 text-white disabled:opacity-40">{busy ? 'Creating…' : 'Create & approve campaign'}</button>
    </div>}
  </div>);
}
