import { useRef, useState, DragEvent, KeyboardEvent } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Archive,
  UploadCloud,
  X,
  AlertCircle,
  FileCheck,
} from 'lucide-react';

interface UploadDropzonesProps {
  sheet: File | null;
  setSheet: (file: File | null) => void;
  docs: File[];
  setDocs: (files: File[]) => void;
  zip: File | null;
  setZip: (file: File | null) => void;
  onClearAnalysis: () => void;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function UploadDropzones({
  sheet,
  setSheet,
  docs,
  setDocs,
  zip,
  setZip,
  onClearAnalysis,
}: UploadDropzonesProps) {
  const [sheetDragging, setSheetDragging] = useState(false);
  const [docsDragging, setDocsDragging] = useState(false);
  const [zipDragging, setZipDragging] = useState(false);

  const sheetInputRef = useRef<HTMLInputElement | null>(null);
  const docsInputRef = useRef<HTMLInputElement | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  // Validate extensions
  const isSheetExtValid = (file: File) => /\.(xlsx|csv)$/i.test(file.name);
  const isDocExtValid = (file: File) => /\.(pdf|docx)$/i.test(file.name);
  const isZipExtValid = (file: File) => /\.zip$/i.test(file.name);

  // 1. Spreadsheet Handlers
  const handleSheetSelect = (file: File | null) => {
    setSheet(file);
    onClearAnalysis();
  };

  const handleSheetDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setSheetDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleSheetSelect(file);
  };

  // 2. Documents Handlers
  const handleDocsSelect = (newFiles: FileList | null) => {
    if (!newFiles) return;
    const combined = [...docs, ...Array.from(newFiles)];
    const unique = combined.filter(
      (f, index, self) => index === self.findIndex((t) => t.name === f.name)
    );
    setDocs(unique);
    onClearAnalysis();
  };

  const handleDocsDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDocsDragging(false);
    handleDocsSelect(e.dataTransfer.files);
  };

  const removeDoc = (fileName: string) => {
    setDocs(docs.filter((d) => d.name !== fileName));
    onClearAnalysis();
  };

  // 3. ZIP Handlers
  const handleZipSelect = (file: File | null) => {
    setZip(file);
    onClearAnalysis();
  };

  const handleZipDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setZipDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleZipSelect(file);
  };

  const totalDocsSize = docs.reduce((acc, curr) => acc + curr.size, 0);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>, ref: React.RefObject<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      ref.current?.click();
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-6 md:p-8 space-y-8">
      {/* Card Header with Green Icon Tile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#ecfdf5] text-[#10b981] flex items-center justify-center shrink-0 shadow-2xs">
            <FileText className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Upload Spreadsheet & Documents</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Select or drop your recipient roster and individual matched documents
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200/80 self-start sm:self-auto">
          Max 10 MB per file
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Spreadsheet */}
        <div className="flex flex-col rounded-2xl border border-slate-200/70 bg-[#f8fafc]/70 hover:bg-[#f8fafc] transition-colors p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-[#4f46e5]">
              <FileSpreadsheet className="w-5 h-5" />
              <span className="text-sm font-bold text-slate-900">Spreadsheet</span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#eff6ff] text-[#2563eb]">
              Required
            </span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Upload recipient table (.xlsx or .csv) containing names, emails & document references.
          </p>

          <input
            ref={sheetInputRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={(e) => handleSheetSelect(e.target.files?.[0] ?? null)}
            className="hidden"
            id="sheet-upload-input"
            aria-label="Upload recipient spreadsheet"
          />

          {!sheet ? (
            <div
              tabIndex={0}
              role="button"
              aria-label="Click or drag a spreadsheet here"
              onClick={() => sheetInputRef.current?.click()}
              onKeyDown={(e) => handleKeyDown(e, sheetInputRef)}
              onDragOver={(e) => {
                e.preventDefault();
                setSheetDragging(true);
              }}
              onDragLeave={() => setSheetDragging(false)}
              onDrop={handleSheetDrop}
              className={`flex-1 min-h-[200px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-all ${
                sheetDragging
                  ? 'border-[#7c3aed] bg-[#f5f3ff] scale-[1.01]'
                  : 'border-slate-300 hover:border-[#7c3aed] hover:bg-white bg-white/70'
              }`}
            >
              <UploadCloud className="w-10 h-10 text-[#4f46e5] mb-2 stroke-[1.75]" />
              <p className="text-base font-semibold text-slate-900">Click to browse or drop</p>
              <p className="text-sm text-slate-500 mt-1">Supports .xlsx or .csv</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`py-3 px-4 rounded-xl border flex items-start justify-between gap-2.5 ${
                  !isSheetExtValid(sheet) || sheet.size > MAX_FILE_SIZE
                    ? 'bg-[#fee2e2]/60 border-rose-300 text-rose-900'
                    : 'bg-white border-emerald-200 text-slate-800 shadow-2xs'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileCheck className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate text-slate-900">{sheet.name}</p>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">{formatSize(sheet.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSheetSelect(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                  aria-label="Remove spreadsheet file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!isSheetExtValid(sheet) && (
                <p className="text-xs text-rose-600 flex items-center gap-1 font-semibold">
                  <AlertCircle className="w-4 h-4" /> Invalid file type. Must be .xlsx or .csv
                </p>
              )}
              {sheet.size > MAX_FILE_SIZE && (
                <p className="text-xs text-rose-600 flex items-center gap-1 font-semibold">
                  <AlertCircle className="w-4 h-4" /> File exceeds 10 MB limit
                </p>
              )}
            </div>
          )}
        </div>

        {/* Card 2: Individual Documents */}
        <div className="flex flex-col rounded-2xl border border-slate-200/70 bg-[#f8fafc]/70 hover:bg-[#f8fafc] transition-colors p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-[#4f46e5]">
              <FileText className="w-5 h-5" />
              <span className="text-sm font-bold text-slate-900">Documents</span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#ecfdf5] text-[#059669]">
              {docs.length} selected
            </span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Select or drag all recipient PDF or DOCX documents to match 1-to-1.
          </p>

          <input
            ref={docsInputRef}
            type="file"
            multiple
            accept=".pdf,.docx"
            onChange={(e) => handleDocsSelect(e.target.files)}
            className="hidden"
            id="docs-upload-input"
            aria-label="Upload recipient documents"
          />

          <div
            tabIndex={0}
            role="button"
            aria-label="Click or drag documents here"
            onClick={() => docsInputRef.current?.click()}
            onKeyDown={(e) => handleKeyDown(e, docsInputRef)}
            onDragOver={(e) => {
              e.preventDefault();
              setDocsDragging(true);
            }}
            onDragLeave={() => setDocsDragging(false)}
            onDrop={handleDocsDrop}
            className={`min-h-[200px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-all ${
              docsDragging
                ? 'border-[#7c3aed] bg-[#f5f3ff] scale-[1.01]'
                : 'border-slate-300 hover:border-[#7c3aed] hover:bg-white bg-white/70'
            }`}
          >
            <UploadCloud className="w-10 h-10 text-[#4f46e5] mb-2 stroke-[1.75]" />
            <p className="text-base font-semibold text-slate-900">Choose or drop files</p>
            <p className="text-sm text-slate-500 mt-1">Supports .pdf or .docx</p>
          </div>

          {/* Files Selected Overview & Scrollable List */}
          {docs.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-slate-600 font-semibold px-1">
                <span>{docs.length} files ({formatSize(totalDocsSize)})</span>
                <button
                  type="button"
                  onClick={() => {
                    setDocs([]);
                    onClearAnalysis();
                  }}
                  className="text-[#4f46e5] hover:underline font-bold"
                >
                  Clear all
                </button>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {docs.map((d) => {
                  const isTooLarge = d.size > MAX_FILE_SIZE;
                  const isBadExt = !isDocExtValid(d);

                  return (
                    <div
                      key={d.name}
                      className={`flex items-center justify-between py-2 px-3 rounded-lg border text-sm gap-2 ${
                        isTooLarge || isBadExt
                          ? 'bg-[#fee2e2]/60 border-rose-300 text-rose-900 font-medium'
                          : 'bg-white border-slate-200 text-slate-800 shadow-2xs'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#7c3aed] shrink-0" />
                        <span className="truncate text-xs font-semibold">{d.name}</span>
                        <span className="text-xs text-slate-500 shrink-0">
                          ({formatSize(d.size)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDoc(d.name)}
                        className="text-slate-400 hover:text-slate-700 p-1 transition-colors"
                        aria-label={`Remove ${d.name}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Card 3: ZIP Archive Option */}
        <div className="flex flex-col rounded-2xl border border-slate-200/70 bg-[#f8fafc]/70 hover:bg-[#f8fafc] transition-colors p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-[#4f46e5]">
              <Archive className="w-5 h-5" />
              <span className="text-sm font-bold text-slate-900">…or One ZIP Archive</span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
              Optional
            </span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Alternative: Upload all documents packed inside one uncompressed or standard .zip file.
          </p>

          <input
            ref={zipInputRef}
            type="file"
            accept=".zip"
            onChange={(e) => handleZipSelect(e.target.files?.[0] ?? null)}
            className="hidden"
            id="zip-upload-input"
            aria-label="Upload ZIP archive of documents"
          />

          {!zip ? (
            <div
              tabIndex={0}
              role="button"
              aria-label="Click or drag a ZIP archive here"
              onClick={() => zipInputRef.current?.click()}
              onKeyDown={(e) => handleKeyDown(e, zipInputRef)}
              onDragOver={(e) => {
                e.preventDefault();
                setZipDragging(true);
              }}
              onDragLeave={() => setZipDragging(false)}
              onDrop={handleZipDrop}
              className={`flex-1 min-h-[200px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-all ${
                zipDragging
                  ? 'border-[#7c3aed] bg-[#f5f3ff] scale-[1.01]'
                  : 'border-slate-300 hover:border-[#7c3aed] hover:bg-white bg-white/70'
              }`}
            >
              <UploadCloud className="w-10 h-10 text-[#4f46e5] mb-2 stroke-[1.75]" />
              <p className="text-base font-semibold text-slate-900">Browse or drop ZIP</p>
              <p className="text-sm text-slate-500 mt-1">Supports .zip archives</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`py-3 px-4 rounded-xl border flex items-start justify-between gap-2.5 ${
                  !isZipExtValid(zip) || zip.size > MAX_FILE_SIZE * 5
                    ? 'bg-[#fee2e2]/60 border-rose-300 text-rose-900'
                    : 'bg-white border-emerald-200 text-slate-800 shadow-2xs'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileCheck className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate text-slate-900">{zip.name}</p>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">{formatSize(zip.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleZipSelect(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                  aria-label="Remove zip file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!isZipExtValid(zip) && (
                <p className="text-xs text-rose-600 flex items-center gap-1 font-semibold">
                  <AlertCircle className="w-4 h-4" /> Must be a valid .zip archive
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
