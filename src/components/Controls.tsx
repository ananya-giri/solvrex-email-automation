'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  XCircle,
  FileSpreadsheet,
  Download,
  Loader2,
} from 'lucide-react';

const BTN_CONFIG: Record<string, { label: string; icon: any; cls: string }[]> = {
  APPROVED: [
    {
      label: 'start',
      icon: Play,
      cls: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs',
    },
    {
      label: 'cancel',
      icon: XCircle,
      cls: 'bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200',
    },
  ],
  RUNNING: [
    {
      label: 'pause',
      icon: Pause,
      cls: 'bg-amber-500 hover:bg-amber-400 text-white shadow-xs',
    },
    {
      label: 'cancel',
      icon: XCircle,
      cls: 'bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200',
    },
  ],
  PAUSED: [
    {
      label: 'resume',
      icon: Play,
      cls: 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs',
    },
    {
      label: 'cancel',
      icon: XCircle,
      cls: 'bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200',
    },
  ],
};

export default function Controls({ id, status }: { id: string; status: string }) {
  const r = useRouter();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function go(action: string) {
    if (action === 'cancel' && !confirm('Cancel all pending emails in this campaign?')) return;
    setBusy(true);
    setErr('');
    try {
      const res = await fetch(`/api/campaigns/${id}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const j = await res.json();
        setErr(j.error || 'Action failed');
      }
    } catch (e: any) {
      setErr(e.message || 'Request failed');
    } finally {
      setBusy(false);
      r.refresh();
    }
  }

  const buttons = BTN_CONFIG[status] ?? [];

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {buttons.map((btn) => {
        const Icon = btn.icon;
        return (
          <button
            key={btn.label}
            disabled={busy}
            onClick={() => go(btn.label)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-all disabled:opacity-50 ${btn.cls}`}
            title={`${btn.label} campaign`}
          >
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Icon className="w-3 h-3" />}
            <span>{btn.label}</span>
          </button>
        );
      })}

      {/* Export Reports Buttons */}
      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs text-slate-600 shadow-2xs">
        <a
          href={`/api/campaigns/${id}/report?format=csv`}
          className="px-2 py-0.5 rounded hover:bg-slate-100 hover:text-slate-900 transition-colors font-medium flex items-center gap-1"
          title="Export CSV Report"
        >
          <FileSpreadsheet className="w-3 h-3 text-slate-400" />
          <span>CSV</span>
        </a>
        <span className="text-slate-300">|</span>
        <a
          href={`/api/campaigns/${id}/report?format=xlsx`}
          className="px-2 py-0.5 rounded hover:bg-slate-100 hover:text-slate-900 transition-colors font-medium flex items-center gap-1"
          title="Export Excel Report"
        >
          <Download className="w-3 h-3 text-slate-400" />
          <span>XLSX</span>
        </a>
      </div>

      {err && (
        <span className="text-xs text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
          {err}
        </span>
      )}
    </div>
  );
}
