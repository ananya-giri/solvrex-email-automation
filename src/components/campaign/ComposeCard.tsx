import { useRef } from 'react';
import { Mail, Sparkles, Code2, Eye } from 'lucide-react';
import { render } from '@/lib/templates';

interface ComposeCardProps {
  name: string;
  setName: (val: string) => void;
  subject: string;
  setSubject: (val: string) => void;
  body: string;
  setBody: (val: string) => void;
  tplErr: string;
}

export default function ComposeCard({
  name,
  setName,
  subject,
  setSubject,
  body,
  setBody,
  tplErr,
}: ComposeCardProps) {
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const insertPlaceholder = (tag: string) => {
    const el = bodyRef.current;
    const token = `{{${tag}}}`;
    if (!el) {
      setBody(body + token);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);

    // Restore cursor position directly after the inserted token
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const sampleValues = {
    name: 'Priya Sharma',
    document: 'invoice_001.pdf',
    sender: 'hr-finance@company.com',
  };

  let previewSubject = subject;
  let previewBody = body;
  try {
    previewSubject = render(subject, sampleValues);
    previewBody = render(body, sampleValues);
  } catch {
    // Fallback to raw on parsing error
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-6 md:p-8 space-y-8">
      {/* Card Header with Icon Tile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#ede9fe] text-[#7c3aed] flex items-center justify-center shrink-0 shadow-2xs">
            <Mail className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Campaign Identity & Compose</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Draft your email template with dynamic recipient personalization tags
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ede9fe]/80 text-[#7c3aed] border border-indigo-200/80 shadow-2xs self-start sm:self-auto">
          <Sparkles className="w-3.5 h-3.5 text-[#7c3aed]" />
          <span>Personalization Enabled</span>
        </div>
      </div>

      {/* Main Grid: Form Left, Live Preview Right on LG screens */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
        {/* Left Column: Form Fields */}
        <div className="space-y-6">
          {/* Campaign Name */}
          <div className="space-y-2">
            <label htmlFor="campaign-name" className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Campaign Name
            </label>
            <input
              id="campaign-name"
              placeholder="e.g. Q4 Performance Bonus Letters & Tax Statements"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-12 bg-white border border-slate-200/90 rounded-xl px-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all font-medium shadow-2xs"
            />
            <p className="text-xs text-slate-500">
              Internal reference name visible on your dashboard and delivery reports.
            </p>
          </div>

          {/* Email Subject */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="email-subject" className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                Email Subject
              </label>
              <span
                className={`text-xs font-mono font-medium ${
                  subject.length > 998 ? 'text-rose-600 font-bold' : 'text-slate-500'
                }`}
              >
                {subject.length} / 998 chars
              </span>
            </div>
            <input
              id="email-subject"
              aria-label="Email subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter an email subject (e.g. Confidential Documents for {{name}})"
              className="w-full h-12 bg-white border border-slate-200/90 rounded-xl px-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all font-medium shadow-2xs"
            />
          </div>

          {/* Email Message Body */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="email-body" className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                Email Message Body
              </label>
              <span className="text-xs font-mono text-slate-500">
                {body.length.toLocaleString()} characters
              </span>
            </div>
            <div className="relative">
              <textarea
                id="email-body"
                ref={bodyRef}
                aria-label="Email message"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={9}
                placeholder="Write the email message here. Placeholders like {{name}} will be automatically replaced with each recipient's actual details."
                className="w-full min-h-[260px] p-4 pt-4 pb-4 bg-white border border-slate-200/90 rounded-xl text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all font-mono leading-relaxed block overflow-y-auto resize-y shadow-2xs"
              />
            </div>
          </div>

          {/* Placeholder Toolbar Chips */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wide">
              <Code2 className="w-4 h-4 text-slate-500" />
              <span>Insert placeholder tag at cursor:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {(['name', 'document', 'sender'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => insertPlaceholder(p)}
                  className="px-3 py-1.5 rounded-xl bg-[#ede9fe] hover:bg-[#ddd6fe] text-[#7c3aed] border border-[#c4b5fd]/60 font-mono text-sm font-semibold transition-all shadow-2xs active:scale-95 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  title={`Insert {{${p}}} tag`}
                >
                  + {`{{${p}}}`}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              Tags are replaced per-recipient: <code className="text-slate-700 font-semibold">&#123;&#123;name&#125;&#125;</code> (full name), <code className="text-slate-700 font-semibold">&#123;&#123;document&#125;&#125;</code> (attachment name), <code className="text-slate-700 font-semibold">&#123;&#123;sender&#125;&#125;</code> (your email).
            </p>
          </div>

          {/* Template Error Banner */}
          {tplErr && (
            <div className="p-4 rounded-xl bg-[#fee2e2]/60 border border-rose-200 text-[#ef4444] text-sm font-medium" role="alert">
              Template Error: {tplErr}
            </div>
          )}
        </div>

        {/* Right Column: Live Sample Preview (Sticky on LG) */}
        <div className="lg:sticky lg:top-8 bg-gradient-to-br from-[#f5f3ff] via-white to-[#ede9fe]/40 rounded-2xl border border-indigo-100/90 p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-indigo-100">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <Eye className="w-4 h-4 text-[#7c3aed]" />
              <span>Live Sample Preview</span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/90 border border-indigo-200 text-indigo-800 shadow-2xs">
              Simulation
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex items-center gap-2 text-slate-600">
              <span className="w-16 font-semibold uppercase text-[11px] text-slate-500">To:</span>
              <span className="text-slate-900 font-medium">priya.sharma@example.com</span>
            </div>
            <div className="flex items-center gap-2 text-slate-600">
              <span className="w-16 font-semibold uppercase text-[11px] text-slate-500">From:</span>
              <span className="text-slate-900 font-medium">{sampleValues.sender}</span>
            </div>
            <div className="flex items-baseline gap-2 text-slate-600">
              <span className="w-16 font-semibold uppercase text-[11px] text-slate-500">Subject:</span>
              <span className="text-slate-900 font-bold break-words flex-1">
                {previewSubject || <span className="text-slate-400 italic">(subject empty)</span>}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-600 pt-1">
              <span className="w-16 font-semibold uppercase text-[11px] text-slate-500">Attach:</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-800 text-xs font-semibold shadow-2xs">
                📎 {sampleValues.document}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200/80 font-mono text-sm text-slate-800 whitespace-pre-wrap leading-relaxed shadow-2xs max-h-[320px] overflow-y-auto">
            {previewBody || <span className="text-slate-400 italic">(email message body empty)</span>}
          </div>

          <p className="text-xs text-slate-500 italic text-center">
            Previews simulated values for Priya Sharma. Actual values will resolve per-recipient upon sending.
          </p>
        </div>
      </div>
    </div>
  );
}
