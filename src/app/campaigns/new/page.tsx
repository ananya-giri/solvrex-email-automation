'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { DEFAULT_TEMPLATE, render } from '@/lib/templates';
import {
  ArrowLeft,
  Mail,
  FileSpreadsheet,
  FileText,
  Archive,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Send,
  Loader2,
} from 'lucide-react';

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function NewCampaign() {
  const r = useRouter();
  const [sheet, setSheet] = useState<File | null>(null);
  const [docs, setDocs] = useState<File[]>([]);
  const [zip, setZip] = useState<File | null>(null);
  const [a, setA] = useState<any>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [subject, setSubject] = useState(DEFAULT_TEMPLATE.subject);
  const [body, setBody] = useState(DEFAULT_TEMPLATE.body);
  const [shared, setShared] = useState<string[]>([]);
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function analyze(m?: Record<string, string>) {
    if (!sheet) return setErr('Choose a spreadsheet');
    setBusy(true);
    setErr('');
    try {
      const f = new FormData();
      f.set('sheet', sheet);
      f.set('files', JSON.stringify(docs.map((d) => d.name)));
      if (zip) f.set('zip', zip);
      if (m) f.set('mapping', JSON.stringify(m));

      const res = await fetch('/api/campaigns/preview', { method: 'POST', body: f });
      const j = await res.json();
      if (!res.ok) return setErr(j.error);
      setA(j);
      setMapping(j.mapping);
    } catch (e: any) {
      setErr(e.message || 'Analysis failed');
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    if (!sheet) return;
    setBusy(true);
    setErr('');
    try {
      const f = new FormData();
      f.set('sheet', sheet);
      docs.forEach((d) => f.append('docs', d));
      if (zip) f.set('zip', zip);
      f.set('mapping', JSON.stringify(mapping));
      f.set('name', name);
      f.set('subject', subject);
      f.set('body', body);
      f.set('confirmedShared', JSON.stringify(shared));
      f.set('approved', 'true');

      const res = await fetch('/api/campaigns', { method: 'POST', body: f });
      const j = await res.json();
      if (!res.ok) return setErr(j.error);
      r.push('/campaigns/' + j.id);
    } catch (e: any) {
      setErr(e.message || 'Creation failed');
    } finally {
      setBusy(false);
    }
  }

  const matches: any[] = a?.matches ?? [];
  const sharedW = matches.filter((m) => m.status === 'SHARED_WARNING');
  const tplErr = (() => {
    try {
      const v = { name: '', document: '', sender: '' };
      render(subject, v);
      render(body, v);
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  })();

  const preview = (i: number) => {
    const row = a.rows[i],
      m = matches[i];
    try {
      const v = {
        name: row.name,
        document: m?.filename ?? '(no document)',
        sender: 'your connected Gmail address',
      };
      return `To: ${row.email}\nSubject: ${render(subject, v)}\nAttachment: ${v.document}\n\n${render(
        body,
        v
      )}`;
    } catch (e) {
      return (e as Error).message;
    }
  };

  const blocked =
    !!tplErr ||
    !subject.trim() ||
    !body.trim() ||
    !a ||
    a.needsMapping ||
    a.issues.length > 0 ||
    matches.some((m) => m.status === 'MISSING' || m.status === 'AMBIGUOUS') ||
    sharedW.some((m) => !shared.includes(m.recipientEmail));

  return (
    <div className="max-w-5xl space-y-8 animate-fade-in pb-16">
      {/* Top Navigation & Title */}
      <div className="space-y-3 pb-6 border-b border-slate-200/80">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Create New Campaign
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Draft personalized emails, upload recipient spreadsheets, and match 1-to-1 document attachments.
            </p>
          </div>
        </div>
      </div>

      {/* Error Callout */}
      {err && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Validation Issue</p>
            <p className="mt-0.5 text-rose-700">{err}</p>
          </div>
        </div>
      )}

      {/* Step 1: Campaign Identity & Template Composer */}
      <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold flex items-center justify-center">
              1
            </span>
            <h2 className="text-base font-bold text-slate-900">Campaign Identity & Compose</h2>
          </div>
          <span className="text-xs text-slate-500">Universal template</span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Campaign Name
            </label>
            <input
              placeholder="e.g. Q4 Performance Letters & Tax Reports"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Email Subject
            </label>
            <input
              aria-label="Email subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter a subject"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Email Message Body
              </label>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                <span>Personalization tags supported</span>
              </div>
            </div>
            <textarea
              aria-label="Email message"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={7}
              placeholder="Write the email message here…"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono leading-relaxed"
            />
          </div>

          {/* Placeholders Toolbar */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-slate-500 font-medium">Insert placeholder:</span>
            {['name', 'document', 'sender'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setBody(body + `{{${p}}}`)}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 font-mono font-medium transition-colors"
              >
                + {`{{${p}}}`}
              </button>
            ))}
          </div>

          {tplErr && (
            <p className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
              {tplErr}
            </p>
          )}
        </div>
      </div>

      {/* Step 2: Data & Document Attachments */}
      <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold flex items-center justify-center">
              2
            </span>
            <h2 className="text-base font-bold text-slate-900">Upload Spreadsheet & Documents</h2>
          </div>
          <span className="text-xs text-slate-500">XLSX, CSV, PDF, DOCX, ZIP</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Spreadsheet Upload */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors space-y-2">
            <div className="flex items-center gap-2 text-indigo-600">
              <FileSpreadsheet className="w-4 h-4" />
              <span className="text-xs font-bold text-slate-800">Spreadsheet (.xlsx / .csv)</span>
            </div>
            <p className="text-[11px] text-slate-500">Contains recipient names, emails & document references.</p>
            <input
              type="file"
              accept=".xlsx,.csv"
              onChange={(e) => {
                setSheet(e.target.files?.[0] ?? null);
                setA(null);
              }}
              className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
            />
            {sheet && (
              <span className="text-[11px] font-semibold text-emerald-600 block truncate">
                ✓ {sheet.name}
              </span>
            )}
          </div>

          {/* Multiple Documents */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors space-y-2">
            <div className="flex items-center gap-2 text-indigo-600">
              <FileText className="w-4 h-4" />
              <span className="text-xs font-bold text-slate-800">Documents (.pdf / .docx)</span>
            </div>
            <p className="text-[11px] text-slate-500">Select one or multiple files to match to recipients.</p>
            <input
              type="file"
              multiple
              accept=".pdf,.docx"
              onChange={(e) => {
                setDocs([...(e.target.files ?? [])]);
                setA(null);
              }}
              className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
            />
            <span className="text-[11px] font-medium text-slate-600 block">
              {docs.length} individual file(s) selected
            </span>
          </div>

          {/* ZIP Archive Option */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors space-y-2">
            <div className="flex items-center gap-2 text-indigo-600">
              <Archive className="w-4 h-4" />
              <span className="text-xs font-bold text-slate-800">…or One ZIP Archive</span>
            </div>
            <p className="text-[11px] text-slate-500">ZIP with subfolders/files unpacked safely on server.</p>
            <input
              type="file"
              accept=".zip"
              onChange={(e) => {
                setZip(e.target.files?.[0] ?? null);
                setA(null);
              }}
              className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
            />
            {zip && (
              <span className="text-[11px] font-semibold text-emerald-600 block truncate">
                ✓ {zip.name}
              </span>
            )}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            disabled={busy || !sheet}
            onClick={() => analyze()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 transition-all shadow-sm"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
            <span>{busy ? 'Working…' : 'Match Documents'}</span>
          </button>
        </div>
      </div>

      {/* Step 3: Column Mapping & Verification */}
      {a && (
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h2 className="text-base font-bold text-slate-900">Column Mapping & Strict Match</h2>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              {a.rows?.length ?? 0} Recipients Detected
            </span>
          </div>

          {/* Mapping Selectors */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="text-xs font-semibold text-slate-700">Select Spreadsheet Columns:</div>
            <div className="flex flex-wrap items-center gap-4">
              {['name', 'email', 'documentRef'].map((f) => (
                <label key={f} className="text-xs font-medium text-slate-600 space-y-1">
                  <span className="uppercase font-semibold tracking-wider text-[11px] block">{f}</span>
                  <select
                    value={mapping[f] ?? ''}
                    onChange={(e) => setMapping({ ...mapping, [f]: e.target.value })}
                    className="block bg-white rounded-xl border border-slate-300 p-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">— Choose Column —</option>
                    {a.sheet?.headers?.map((h: string) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              ))}

              <button
                onClick={() => analyze(mapping)}
                className="self-end px-4 py-2 rounded-xl text-xs font-semibold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 transition-colors shadow-2xs"
              >
                Apply mapping
              </button>
            </div>
          </div>

          {/* Warnings / Issues */}
          {a.zipRejected?.length > 0 && (
            <ul className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 space-y-1 border border-amber-200">
              <li className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Skipped ZIP entries:
              </li>
              {a.zipRejected.map((z: any, k: number) => (
                <li key={k} className="pl-5">
                  {z.name}: {z.reason}
                </li>
              ))}
            </ul>
          )}

          {a.needsMapping ? (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
              Map Name, Email and Document columns before matching.
            </div>
          ) : (
            <>
              {a.issues.length > 0 && (
                <ul className="rounded-xl bg-rose-50 p-3.5 text-xs text-rose-800 space-y-1 border border-rose-200">
                  <li className="font-bold">Validation Errors Found:</li>
                  {a.issues.map((i: any, k: number) => (
                    <li key={k}>
                      Row {i.row}: {i.type} {i.email}
                    </li>
                  ))}
                </ul>
              )}

              {/* Matched Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-2.5 px-4">Recipient</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3">Matched Document</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {a.rows.map((row: any, i: number) => {
                      const m = matches[i];
                      const isMatched = m?.status === 'MATCHED';
                      return (
                        <tr key={i} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-semibold text-slate-900">{row.name}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{row.email}</td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {m?.filename ?? row.documentRef}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isMatched ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {m?.status}
                            </span>
                            {m?.status === 'SHARED_WARNING' && (
                              <label className="ml-2 inline-flex items-center gap-1.5 text-[11px] text-amber-700 cursor-pointer font-medium">
                                <input
                                  type="checkbox"
                                  checked={shared.includes(m.recipientEmail)}
                                  onChange={(e) =>
                                    setShared(
                                      e.target.checked
                                        ? [...shared, m.recipientEmail]
                                        : shared.filter((x) => x !== m.recipientEmail)
                                    )
                                  }
                                  className="rounded text-indigo-600"
                                />
                                confirm shared
                              </label>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Step 4: Individual Email Previews */}
      {a && !a.needsMapping && a.rows.length > 0 && (
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold flex items-center justify-center">
                4
              </span>
              <h2 className="text-base font-bold text-slate-900">Personalized Email Previews</h2>
            </div>
            <span className="text-xs text-slate-500">Live render preview</span>
          </div>

          <div className="space-y-3">
            {a.rows.map((row: any, i: number) => (
              <details
                key={`${row.email}-${i}`}
                className="rounded-xl border border-slate-200 p-3 bg-slate-50/50 group"
                open={i === 0}
              >
                <summary className="cursor-pointer text-xs sm:text-sm font-semibold text-slate-800 flex items-center justify-between">
                  <span>
                    {row.name} — <span className="font-mono text-slate-500">{row.email}</span> ·{' '}
                    <span className="text-indigo-600 font-normal">
                      {matches[i]?.filename ?? 'No matched document'}
                    </span>
                  </span>
                  <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform" />
                </summary>
                <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-white p-4 font-mono text-xs text-slate-700 border border-slate-200/80 leading-relaxed">
                  {preview(i)}
                </pre>
              </details>
            ))}
          </div>
        </div>
      )}

      {/* Step 5: Final Review & Approval */}
      {a && !a.needsMapping && (
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4 animate-fade-in">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
            <input
              type="checkbox"
              id="confirm-compliance"
              checked={ok}
              onChange={(e) => setOk(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            <label
              htmlFor="confirm-compliance"
              className="text-xs sm:text-sm text-slate-700 font-medium cursor-pointer"
            >
              I reviewed every recipient–document mapping and email preview. I confirm recipients are
              authorized and opt-outs are respected.
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              disabled={blocked || !ok || busy}
              onClick={create}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-lg shadow-emerald-600/25 disabled:opacity-40 transition-all duration-200"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>{busy ? 'Creating…' : 'Create & approve campaign'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
