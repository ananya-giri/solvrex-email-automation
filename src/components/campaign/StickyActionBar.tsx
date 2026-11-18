import { Layers, Loader2, AlertCircle, ArrowUp } from 'lucide-react';

interface StickyActionBarProps {
  sheetSelected: boolean;
  docsCount: number;
  hasZip: boolean;
  hasAnalysis: boolean;
  busy: boolean;
  onMatch: () => void;
}

export default function StickyActionBar({
  sheetSelected,
  docsCount,
  hasZip,
  hasAnalysis,
  busy,
  onMatch,
}: StickyActionBarProps) {
  const canMatch = sheetSelected && !busy;

  const missingHint = (() => {
    if (!sheetSelected && docsCount === 0 && !hasZip) {
      return 'Add a spreadsheet (.xlsx/.csv) and at least one document (.pdf/.docx)';
    }
    if (!sheetSelected) {
      return 'Add a recipient spreadsheet (.xlsx/.csv)';
    }
    if (docsCount === 0 && !hasZip) {
      return 'Upload at least one document (.pdf/.docx) or ZIP';
    }
    return '';
  })();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-xl py-3.5 transition-all">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Status / Missing Hint */}
        <div className="flex items-center gap-2.5 text-sm">
          {missingHint ? (
            <span className="text-[#d97706] font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#f59e0b] shrink-0" />
              <span>Missing: {missingHint}</span>
            </span>
          ) : hasAnalysis ? (
            <span className="text-[#059669] font-semibold flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse"></span>
              <span>Documents analyzed. Scroll down to review matches and complete approval.</span>
            </span>
          ) : (
            <span className="text-slate-600 font-medium">
              Spreadsheet and documents ready to be matched.
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={scrollToTop}
            className="p-2.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors hidden md:inline-flex"
            title="Scroll to top"
            aria-label="Scroll to top"
          >
            <ArrowUp className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={!canMatch}
            onClick={onMatch}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl text-base font-semibold text-white bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] shadow-md shadow-indigo-600/25 hover:shadow-xl hover:shadow-indigo-600/35 hover:-translate-y-0.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0 transition-all shrink-0"
          >
            {busy ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Layers className="w-5 h-5" />
            )}
            <span>{busy ? 'Matching Documents…' : hasAnalysis ? 'Re-Match Documents' : 'Match Documents'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
