import { ChevronDown, Mail, Paperclip, Eye } from 'lucide-react';
import { PreviewAnalysis } from './types';

interface EmailPreviewsCardProps {
  analysis: PreviewAnalysis;
  preview: (index: number) => string;
}

export default function EmailPreviewsCard({ analysis, preview }: EmailPreviewsCardProps) {
  const rows = analysis.rows ?? [];
  const matches = analysis.matches ?? [];

  if (rows.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-6 md:p-8 space-y-6 animate-fade-in">
      {/* Header with Indigo Icon Tile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#ede9fe] text-[#7c3aed] flex items-center justify-center shrink-0 shadow-2xs">
            <Eye className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Personalized Email Previews</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Inspect exactly how each recipient's email and attachment will render upon sending
            </p>
          </div>
        </div>
        <span className="text-xs font-mono font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200/80 self-start sm:self-auto">
          {rows.length} preview{rows.length === 1 ? '' : 's'} available
        </span>
      </div>

      <div className="space-y-4">
        {rows.map((row, i) => {
          const m = matches[i];
          const filename = m?.filename ?? row.documentRef ?? 'No document linked';

          return (
            <details
              key={`${row.email}-${i}`}
              className="rounded-2xl border border-slate-200/80 bg-[#f8fafc]/50 hover:bg-[#f8fafc] transition-colors group overflow-hidden shadow-2xs"
              open={i === 0}
            >
              <summary className="cursor-pointer p-4 text-sm font-semibold text-slate-900 flex items-center justify-between select-none">
                <div className="flex flex-wrap items-center gap-2.5 truncate">
                  <Mail className="w-4 h-4 text-[#7c3aed] shrink-0" />
                  <span className="font-bold text-slate-900 text-base">{row.name}</span>
                  <span className="text-slate-400 font-normal">·</span>
                  <span className="font-mono text-slate-500 text-xs truncate">{row.email}</span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ede9fe] text-[#7c3aed]">
                    <Paperclip className="w-3.5 h-3.5 text-[#7c3aed] shrink-0" />
                    <span className="truncate max-w-[220px]">{filename}</span>
                  </span>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-open:rotate-180 transition-transform shrink-0" />
              </summary>
              <div className="p-5 pt-1 border-t border-slate-200/60 bg-white">
                <pre className="whitespace-pre-wrap font-mono text-sm text-slate-800 bg-[#f8fafc] p-4 rounded-xl border border-slate-200/80 leading-relaxed overflow-x-auto">
                  {preview(i)}
                </pre>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
