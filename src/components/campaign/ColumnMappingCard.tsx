import { CheckCircle2, AlertTriangle, ArrowRight, Layers } from 'lucide-react';
import { PreviewAnalysis } from './types';

interface ColumnMappingCardProps {
  analysis: PreviewAnalysis;
  mapping: Record<string, string>;
  setMapping: (val: Record<string, string>) => void;
  onApplyMapping: () => void;
  busy: boolean;
}

export default function ColumnMappingCard({
  analysis,
  mapping,
  setMapping,
  onApplyMapping,
  busy,
}: ColumnMappingCardProps) {
  const fields = [
    { key: 'name', label: 'Recipient Name', hint: 'Full Name, Contact, or First Name' },
    { key: 'email', label: 'Recipient Email', hint: 'Primary email address column' },
    { key: 'documentRef', label: 'Document Reference', hint: 'Matched file name or document ID column' },
  ] as const;

  const headers = analysis.sheet?.headers ?? [];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-6 md:p-8 space-y-8 animate-fade-in">
      {/* Header with Amber Icon Tile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#fffbeb] text-[#f59e0b] flex items-center justify-center shrink-0 shadow-2xs">
            <Layers className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Spreadsheet Column Mapping</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Verify header linkages before verifying individual document attachments
            </p>
          </div>
        </div>
        <span className="text-xs font-mono px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-700 font-bold border border-slate-200/80 self-start sm:self-auto">
          {analysis.rows?.length ?? 0} Recipients Detected
        </span>
      </div>

      {/* Selectors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {fields.map(({ key, label, hint }) => {
          const selectedCol = mapping[key] ?? '';
          const isMapped = Boolean(selectedCol);
          const isAutoDetected = isMapped && headers.some((h) => h.toLowerCase().includes(key.toLowerCase()));

          return (
            <div
              key={key}
              className={`p-5 rounded-2xl border transition-all space-y-3 ${
                !isMapped
                  ? 'bg-[#fee2e2]/40 border-rose-300 ring-1 ring-rose-500/20'
                  : 'bg-[#f8fafc]/70 border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor={`map-select-${key}`}
                  className="text-xs font-semibold text-slate-700 uppercase tracking-wide block"
                >
                  {label}
                </label>
                {isAutoDetected ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ecfdf5] text-[#059669]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                    Auto-detected
                  </span>
                ) : !isMapped ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#fee2e2] text-[#ef4444]">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#ef4444]" />
                    Required
                  </span>
                ) : (
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Linked</span>
                )}
              </div>

              <p className="text-xs text-slate-500">{hint}</p>

              <select
                id={`map-select-${key}`}
                value={selectedCol}
                onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}
                className={`w-full h-12 bg-white rounded-xl border border-slate-200/90 px-3 text-sm md:text-base font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 shadow-2xs transition-all ${
                  !isMapped ? 'border-rose-300 text-rose-900 focus:ring-rose-500/20' : 'text-slate-900'
                }`}
              >
                <option value="">— Choose Column —</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          disabled={busy}
          onClick={onApplyMapping}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] shadow-md shadow-indigo-600/25 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50"
        >
          <span>Apply Column Mapping</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
