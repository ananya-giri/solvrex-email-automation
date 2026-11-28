'use client';

import { useCallback, useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Play,
  Pause,
  RotateCcw,
  XCircle,
  FileSpreadsheet,
  Download,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Send,
  FileText,
  Search,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

/* eslint-disable @typescript-eslint/no-explicit-any */
const STATUS_CONFIG: Record<string, { badge: string; dot: string }> = {
  SENT: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  FAILED: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
  SKIPPED: {
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
  QUEUED: {
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  SENDING: {
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500 animate-pulse',
  },
};

export default function CampaignLive({ id, name }: { id: string; name: string }) {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/campaigns/${id}/status`);
      if (r.ok) setD(await r.json());
    } catch {
      // silent retry on interval
    }
  }, [id]);

  useEffect(() => {
    load();

    // Smart polling: fast when active, stops when campaign reaches a terminal state.
    // This avoids unnecessary DB hits for completed/cancelled campaigns.
    const TERMINAL_STATUSES = new Set(['COMPLETED', 'CANCELLED']);
    let intervalMs = 5000; // 5s default for active campaigns
    let timerId: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        const r = await fetch(`/api/campaigns/${id}/status`);
        if (r.ok) {
          const data = await r.json();
          setD(data);
          // Stop polling once we reach a terminal state
          if (TERMINAL_STATUSES.has(data.status)) return;
          // Slow down if campaign is paused/approved (not actively changing)
          intervalMs = data.status === 'RUNNING' ? 3000 : 8000;
        }
      } catch {
        // silent retry
      }
      timerId = setTimeout(poll, intervalMs);
    };

    timerId = setTimeout(poll, intervalMs);
    return () => clearTimeout(timerId);
  }, [load, id]);

  async function act(action: string) {
    const real = d?.mode === 'gmail';
    if (
      action === 'start' &&
      !confirm(
        real
          ? `Send ${d.total} real emails from your connected Gmail account now?`
          : `Mock mode: ${d.total} emails will be SIMULATED (nothing is really sent). Continue?`
      )
    )
      return;
    if (action === 'cancel' && !confirm('Cancel all pending emails in this campaign?')) return;

    setBusy(true);
    setErr('');
    try {
      const r = await fetch(`/api/campaigns/${id}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await r.json().catch(() => ({} as any));
      if (!r.ok) setErr(data.error || 'Action failed');
      // The campaign is RUNNING, but immediate dispatch hit a problem
      // (e.g. Gmail not connected for this user). Show it instead of
      // leaving the queue at 0% with no explanation.
      else if (data.dispatchError)
        setErr(`Started, but dispatch hit a problem: ${data.dispatchError}`);
    } catch (e: any) {
      setErr(e.message || 'Request failed');
    } finally {
      setBusy(false);
      load();
    }
  }

  const filteredJobs = useMemo(() => {
    if (!d?.jobs) return [];
    if (!search.trim()) return d.jobs;
    const q = search.toLowerCase();
    return d.jobs.filter(
      (j: any) =>
        j.name?.toLowerCase().includes(q) ||
        j.email?.toLowerCase().includes(q) ||
        j.document?.toLowerCase().includes(q) ||
        j.status?.toLowerCase().includes(q)
    );
  }, [d, search]);

  if (!d) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-3">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-sm font-medium text-slate-500">Connecting to campaign monitor…</p>
      </div>
    );
  }

  const c = d.counts ?? {};
  const done = (c.SENT ?? 0) + (c.FAILED ?? 0) + (c.SKIPPED ?? 0);
  const pct = d.total ? Math.round((done / d.total) * 100) : 0;
  const isGmail = d.mode === 'gmail';

  const B = (action: string, label: string, icon: any, cls = 'bg-slate-900 text-white') => {
    const Icon = icon;
    return (
      <button
        disabled={busy}
        onClick={() => act(action)}
        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 ${cls}`}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon className="w-4 h-4" />}
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in pb-12 max-w-6xl mx-auto">
      {/* Back to Dashboard Link & Title */}
      <div className="space-y-3 pb-6 border-b border-slate-200/80">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  {name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                  {d.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Campaign ID: <span className="font-mono">{id}</span>
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            {d.status === 'APPROVED' &&
              B('start', 'Send All Emails', Play, 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20')}
            {d.status === 'RUNNING' &&
              B('pause', 'Pause Dispatch', Pause, 'bg-amber-500 hover:bg-amber-400 text-white')}
            {d.status === 'PAUSED' &&
              B('resume', 'Resume Dispatch', Play, 'bg-indigo-600 hover:bg-indigo-500 text-white')}
            {['APPROVED', 'RUNNING', 'PAUSED'].includes(d.status) &&
              B('cancel', 'Cancel Pending', XCircle, 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200')}
            {(c.FAILED ?? 0) > 0 &&
              ['RUNNING', 'PAUSED', 'COMPLETED'].includes(d.status) &&
              B('retry', `Retry ${c.FAILED} Failed`, RotateCcw, 'bg-slate-800 hover:bg-slate-700 text-white')}

            {/* Reports */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-2xs">
              <a
                href={`/api/campaigns/${id}/report?format=csv`}
                className="px-2.5 py-1 rounded-lg hover:bg-slate-100 font-medium text-slate-700 flex items-center gap-1 transition-colors"
                title="Download CSV"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400" />
                <span>CSV</span>
              </a>
              <span className="text-slate-300">|</span>
              <a
                href={`/api/campaigns/${id}/report?format=xlsx`}
                className="px-2.5 py-1 rounded-lg hover:bg-slate-100 font-medium text-slate-700 flex items-center gap-1 transition-colors"
                title="Download Excel"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>Excel</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Mode Banner */}
      <div
        className={`p-4 rounded-2xl border text-xs flex items-center justify-between ${
          isGmail && d.gmailConnected
            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
            : 'bg-amber-50/80 border-amber-200 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {isGmail
              ? d.gmailConnected
                ? 'Gmail Mode: Emails are verified and safely sent through your connected Google Workspace account.'
                : 'Gmail Mode: No Gmail account is connected for this user — connect it in Settings before sending, or Send All will fail.'
              : 'Simulation Mode: Emails and attachments are verified and safely mocked. No real emails leave this server.'}
          </span>
        </div>
        <span className="font-mono font-bold uppercase text-[10px] px-2 py-0.5 rounded bg-white/60 border border-black/5">
          {d.mode}
        </span>
      </div>

      {/* Error Callout */}
      {err && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {/* Progress & Stat Cards */}
      <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-2">
            <span>Overall Dispatch Progress</span>
            <span className="text-indigo-600 font-mono font-bold text-sm">{pct}%</span>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              style={{ width: `${pct}%` }}
              className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 rounded-full transition-all duration-500"
            />
          </div>
        </div>

        {/* 5 Count Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Processed
            </span>
            <span className="text-xl font-bold text-slate-900 mt-1 block">
              {done} <span className="text-xs font-normal text-slate-400">/ {d.total}</span>
            </span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/60">
            <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider block">
              Sent
            </span>
            <span className="text-xl font-bold text-emerald-800 mt-1 block">
              {c.SENT ?? 0}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200/60">
            <span className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider block">
              Failed
            </span>
            <span className="text-xl font-bold text-rose-800 mt-1 block">
              {c.FAILED ?? 0}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/60">
            <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider block">
              Pending
            </span>
            <span className="text-xl font-bold text-amber-800 mt-1 block">
              {(c.QUEUED ?? 0) + (c.SENDING ?? 0)}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Skipped
            </span>
            <span className="text-xl font-bold text-slate-700 mt-1 block">
              {c.SKIPPED ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* Real-time Jobs Table */}
      <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Email Dispatch Queue</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live status, recipient document attachments and error diagnostic stream.
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search recipients or files…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all w-56 sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-5">Recipient</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Attached Document</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Attempts</th>
                <th className="py-3 px-5">Diagnostics</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                    No recipient records match your filter.
                  </td>
                </tr>
              ) : (
                filteredJobs.map((j: any) => {
                  const statusConf = STATUS_CONFIG[j.status] ?? {
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                    dot: 'bg-slate-400',
                  };
                  return (
                    <tr key={j.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5 font-semibold text-slate-900">{j.name}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{j.email}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-lg">
                          <FileText className="w-3 h-3 text-indigo-500" />
                          <span className="truncate max-w-[150px]">{j.document}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusConf.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusConf.dot}`}></span>
                          {j.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{j.attempts}</td>
                      <td className="py-3 px-5 text-xs">
                        {j.error ? (
                          <span className="text-rose-600 font-medium break-all">{j.error}</span>
                        ) : j.status === 'SENT' ? (
                          <span className="text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Dispatched
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
