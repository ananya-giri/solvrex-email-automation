import { ShieldCheck, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface ApprovalCardProps {
  totalEmails: number;
  totalAttachments: number;
  ok: boolean;
  setOk: (val: boolean) => void;
  blocked: boolean;
  busy: boolean;
  onCreate: () => void;
}

export default function ApprovalCard({
  totalEmails,
  totalAttachments,
  ok,
  setOk,
  blocked,
  busy,
  onCreate,
}: ApprovalCardProps) {
  const canSubmit = !blocked && ok && !busy;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-6 md:p-8 space-y-8 animate-fade-in">
      {/* Header with Rose Icon Tile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#fee2e2] text-[#ef4444] flex items-center justify-center shrink-0 shadow-2xs">
            <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Final Verification & Approval</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Confirm compliance authorization and launch campaign in approved status
            </p>
          </div>
        </div>
      </div>

      {/* Summary Box */}
      <div className="p-5 rounded-2xl bg-[#f8fafc] border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#ecfdf5] text-[#059669] flex items-center justify-center shrink-0 shadow-2xs">
            <CheckCircle2 className="w-6 h-6 text-[#059669]" />
          </div>
          <div>
            <p className="text-base font-bold text-slate-900">
              Ready to Dispatch: <span className="font-mono text-[#4f46e5] font-extrabold">{totalEmails} Emails</span> with{' '}
              <span className="font-mono text-[#4f46e5] font-extrabold">{totalAttachments} Matched Attachments</span>
            </p>
            <p className="text-sm text-slate-500 mt-0.5">
              Each recipient receives their matched document only; subject and body are personalized.
            </p>
          </div>
        </div>
      </div>

      {/* Explicit Compliance Checkbox */}
      <div
        className={`p-5 rounded-2xl border transition-all ${
          ok
            ? 'bg-[#ecfdf5]/40 border-emerald-300 ring-2 ring-emerald-500/10'
            : 'bg-[#f8fafc]/70 border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <input
            type="checkbox"
            id="confirm-compliance"
            checked={ok}
            onChange={(e) => setOk(e.target.checked)}
            className="mt-1 h-5 w-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
          />
          <label
            htmlFor="confirm-compliance"
            className="text-sm sm:text-base text-slate-700 font-medium cursor-pointer leading-relaxed select-none"
          >
            <span className="font-bold text-slate-900">Explicit Compliance Confirmation:</span> I have
            reviewed every recipient–document mapping and personalized email preview. I confirm all
            recipients are authorized, document pairings are strictly accurate, and recipient opt-outs
            are respected.
          </label>
        </div>
      </div>

      {/* Submit Button & Gate Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="text-sm text-slate-600 font-medium">
          {!ok ? (
            <span className="text-[#d97706] flex items-center gap-1.5 font-semibold">
              <AlertCircle className="w-4 h-4 text-[#f59e0b]" /> Check the confirmation box above to proceed.
            </span>
          ) : blocked ? (
            <span className="text-[#ef4444] flex items-center gap-1.5 font-semibold">
              <AlertCircle className="w-4 h-4 text-[#ef4444]" /> Resolve document matching issues before approving.
            </span>
          ) : (
            <span className="text-[#059669] flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-[#059669]" /> All approval gates passed. Ready to launch.
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={onCreate}
          className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl text-base font-semibold text-white bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] shadow-md shadow-indigo-600/25 hover:shadow-xl hover:shadow-indigo-600/35 hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0 shrink-0"
        >
          {busy ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <ShieldCheck className="w-5 h-5" />
          )}
          <span>{busy ? 'Creating & Approving…' : 'Approve & Create Campaign'}</span>
        </button>
      </div>
    </div>
  );
}
