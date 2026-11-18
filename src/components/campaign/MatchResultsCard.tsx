import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Users,
  ShieldAlert,
  Filter,
  FileCheck,
  Layers,
} from 'lucide-react';
import { PreviewAnalysis, MatchItem } from './types';

interface MatchResultsCardProps {
  analysis: PreviewAnalysis;
  shared: string[];
  setShared: (val: string[]) => void;
  blocked: boolean;
  blockReason: string;
}

export default function MatchResultsCard({
  analysis,
  shared,
  setShared,
  blocked,
  blockReason,
}: MatchResultsCardProps) {
  const [filter, setFilter] = useState<'all' | 'attention'>('all');

  const matches = analysis.matches ?? [];
  const rows = analysis.rows ?? [];
  const issues = analysis.issues ?? [];
  const zipRejected = analysis.zipRejected ?? [];

  // Metrics counts
  const matchedCount = matches.filter((m) => m.status === 'MATCHED').length;
  const missingCount = matches.filter((m) => m.status === 'MISSING').length;
  const ambiguousCount = matches.filter((m) => m.status === 'AMBIGUOUS').length;
  const sharedCount = matches.filter((m) => m.status === 'SHARED_WARNING').length;
  const invalidEmailCount = issues.length;

  // Filter rows
  const rowIndices = rows
    .map((_, i) => i)
    .filter((i) => {
      if (filter === 'all') return true;
      const m = matches[i];
      const hasIssue = issues.some((iss) => iss.row === i + 2);
      return m?.status !== 'MATCHED' || hasIssue;
    });

  const toggleShared = (email: string) => {
    if (shared.includes(email)) {
      setShared(shared.filter((e) => e !== email));
    } else {
      setShared([...shared, email]);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-6 md:p-8 space-y-8 animate-fade-in">
      {/* Header with Amber Icon Tile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#fffbeb] text-[#f59e0b] flex items-center justify-center shrink-0 shadow-2xs">
            <Layers className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Document Matching Results</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Strict 1-to-1 attachment matching. Every recipient must have a verified document.
            </p>
          </div>
        </div>

        {/* Filter Toggle Buttons */}
        <div className="flex items-center gap-2 p-1.5 rounded-xl bg-slate-100/80 text-sm font-semibold self-start sm:self-auto border border-slate-200/80">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3.5 py-1.5 rounded-lg transition-all ${
              filter === 'all'
                ? 'bg-white text-slate-900 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('attention')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
              filter === 'attention'
                ? 'bg-white text-[#ef4444] shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Needs Attention ({rows.length - matchedCount})</span>
          </button>
        </div>
      </div>

      {/* 5 Summary KPI Cards: Matching exact Campaigns Page 4-stat-card style with waves */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {/* Card 1: Matched */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#ecfdf5] text-[#10b981] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <CheckCircle2 className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Matched</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                {matchedCount.toLocaleString()}
              </div>
              <div className="text-xs font-semibold text-[#059669] mt-0.5">
                Ready to dispatch
              </div>
            </div>
          </div>
          <div className="mt-2 -mx-5 -mb-5 h-8 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M 0 30 Q 30 18, 70 26 T 140 18 T 200 28 T 240 20 L 240 40 L 0 40 Z" fill="#ecfdf5" />
              <path d="M 0 30 Q 30 18, 70 26 T 140 18 T 200 28 T 240 20" fill="none" stroke="#10b981" strokeWidth="2" />
            </svg>
          </div>
        </div>

        {/* Card 2: Missing */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#fee2e2] text-[#ef4444] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <XCircle className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Missing</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                {missingCount.toLocaleString()}
              </div>
              <div className="text-xs font-semibold text-[#ef4444] mt-0.5">
                Unattached files
              </div>
            </div>
          </div>
          <div className="mt-2 -mx-5 -mb-5 h-8 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M 0 25 Q 30 15, 60 28 T 120 20 T 180 30 T 240 18 L 240 40 L 0 40 Z" fill="#fee2e2" />
              <path d="M 0 25 Q 30 15, 60 28 T 120 20 T 180 30 T 240 18" fill="none" stroke="#ef4444" strokeWidth="2" />
            </svg>
          </div>
        </div>

        {/* Card 3: Ambiguous */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#ede9fe] text-[#7c3aed] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <AlertTriangle className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Ambiguous</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                {ambiguousCount.toLocaleString()}
              </div>
              <div className="text-xs font-semibold text-[#7c3aed] mt-0.5">
                Multiple matches
              </div>
            </div>
          </div>
          <div className="mt-2 -mx-5 -mb-5 h-8 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M 0 30 Q 30 20, 60 25 T 120 18 T 180 25 T 240 20 L 240 40 L 0 40 Z" fill="#ede9fe" />
              <path d="M 0 30 Q 30 20, 60 25 T 120 18 T 180 25 T 240 20" fill="none" stroke="#7c3aed" strokeWidth="2" />
            </svg>
          </div>
        </div>

        {/* Card 4: Shared File */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#fffbeb] text-[#f59e0b] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Users className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Shared</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                {sharedCount.toLocaleString()}
              </div>
              <div className="text-xs font-semibold text-[#d97706] mt-0.5">
                Needs confirmation
              </div>
            </div>
          </div>
          <div className="mt-2 -mx-5 -mb-5 h-8 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M 0 25 Q 30 15, 60 28 T 120 20 T 180 30 T 240 18 L 240 40 L 0 40 Z" fill="#fffbeb" />
              <path d="M 0 25 Q 30 15, 60 28 T 120 20 T 180 30 T 240 18" fill="none" stroke="#f59e0b" strokeWidth="2" />
            </svg>
          </div>
        </div>

        {/* Card 5: Invalid Email */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group col-span-2 sm:col-span-1">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <ShieldAlert className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Invalid</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                {invalidEmailCount.toLocaleString()}
              </div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">
                Syntax issues
              </div>
            </div>
          </div>
          <div className="mt-2 -mx-5 -mb-5 h-8 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M 0 28 Q 40 20, 80 26 T 160 20 T 240 24 L 240 40 L 0 40 Z" fill="#f1f5f9" />
              <path d="M 0 28 Q 40 20, 80 26 T 160 20 T 240 24" fill="none" stroke="#94a3b8" strokeWidth="2" />
            </svg>
          </div>
        </div>
      </div>

      {/* Blocking Alert Banner */}
      {blocked && (
        <div
          role="alert"
          aria-live="polite"
          className="p-5 rounded-2xl bg-[#fee2e2]/60 border border-rose-200 text-rose-900 flex items-start gap-3.5 shadow-2xs"
        >
          <ShieldAlert className="w-5 h-5 text-[#ef4444] shrink-0 mt-0.5" />
          <div className="text-sm leading-relaxed">
            <p className="font-bold text-rose-950 text-base">Campaign Approval Blocked</p>
            <p className="mt-1 text-rose-800">{blockReason}</p>
          </div>
        </div>
      )}

      {/* Skipped ZIP Warnings */}
      {zipRejected.length > 0 && (
        <div className="rounded-xl bg-[#fffbeb] p-4 border border-amber-200 text-sm text-amber-900 space-y-1.5">
          <p className="font-bold flex items-center gap-1.5 text-amber-950">
            <AlertTriangle className="w-4 h-4 text-[#f59e0b]" />
            Skipped files inside ZIP archive:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            {zipRejected.map((z, k) => (
              <li key={k}>
                <span className="font-mono font-semibold">{z.name}</span>: {z.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Validation Issues */}
      {issues.length > 0 && (
        <div className="rounded-xl bg-[#fee2e2]/60 p-4 border border-rose-200 text-sm text-rose-900 space-y-1.5">
          <p className="font-bold flex items-center gap-1.5 text-rose-950">
            <XCircle className="w-4 h-4 text-[#ef4444]" />
            Row Validation Issues:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            {issues.map((iss, k) => (
              <li key={k}>
                Row {iss.row}: <span className="font-semibold">{iss.type}</span> ({iss.email})
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Matching Table: Styled exactly like the Campaigns table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 max-h-[480px] overflow-y-auto shadow-2xs">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-[#f8fafc] backdrop-blur-xs border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-xs z-10">
            <tr>
              <th className="py-3.5 px-5">Recipient Name</th>
              <th className="py-3.5 px-4">Email Address</th>
              <th className="py-3.5 px-4">Matched Document</th>
              <th className="py-3.5 px-5">Match Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {rowIndices.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-12 text-center text-slate-400 font-medium">
                  No recipients match the selected filter.
                </td>
              </tr>
            ) : (
              rowIndices.map((i) => {
                const row = rows[i];
                const m: MatchItem | undefined = matches[i];
                const status = m?.status ?? 'MISSING';
                const isMatched = status === 'MATCHED';
                const isShared = status === 'SHARED_WARNING';
                const isMissing = status === 'MISSING';
                const isAmbiguous = status === 'AMBIGUOUS';

                return (
                  <tr
                    key={i}
                    className={`transition-colors hover:bg-slate-50/80 ${
                      isMissing
                        ? 'bg-rose-50/40'
                        : isAmbiguous
                        ? 'bg-purple-50/40'
                        : isShared
                        ? 'bg-amber-50/30'
                        : ''
                    }`}
                  >
                    <td className="py-3 px-5 font-semibold text-slate-900">{row.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-600 text-xs">{row.email}</td>
                    <td className="py-3 px-4 text-slate-700">
                      <div className="flex items-center gap-2">
                        <FileCheck className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[260px] font-medium">
                          {m?.filename ?? row.documentRef ?? '(none)'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-5 whitespace-nowrap">
                      {isMatched && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ecfdf5] text-[#059669]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#059669]"></span>
                          <span>MATCHED</span>
                        </span>
                      )}

                      {isMissing && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#fee2e2] text-[#ef4444]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444]"></span>
                          <span>MISSING</span>
                        </span>
                      )}

                      {isAmbiguous && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ede9fe] text-[#7c3aed]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#7c3aed]"></span>
                          <span>AMBIGUOUS</span>
                        </span>
                      )}

                      {isShared && (
                        <div className="inline-flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#fffbeb] text-[#d97706]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#d97706]"></span>
                            <span>SHARED</span>
                          </span>
                          <label className="inline-flex items-center gap-1.5 text-xs text-amber-900 cursor-pointer font-semibold">
                            <input
                              type="checkbox"
                              checked={shared.includes(m.recipientEmail)}
                              onChange={() => toggleShared(m.recipientEmail)}
                              className="rounded border-amber-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer h-4 w-4"
                            />
                            <span>Confirm shared</span>
                          </label>
                        </div>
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
  );
}
