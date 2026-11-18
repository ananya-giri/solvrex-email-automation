'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { DEFAULT_TEMPLATE, render } from '@/lib/templates';
import {
  ArrowLeft,
  Mail,
  AlertTriangle,
  Send,
  Sparkles,
} from 'lucide-react';

import { PreviewAnalysis, MatchItem } from '@/components/campaign/types';
import StepIndicator from '@/components/campaign/StepIndicator';
import ComposeCard from '@/components/campaign/ComposeCard';
import UploadDropzones from '@/components/campaign/UploadDropzones';
import ColumnMappingCard from '@/components/campaign/ColumnMappingCard';
import MatchResultsCard from '@/components/campaign/MatchResultsCard';
import EmailPreviewsCard from '@/components/campaign/EmailPreviewsCard';
import ApprovalCard from '@/components/campaign/ApprovalCard';
import StickyActionBar from '@/components/campaign/StickyActionBar';

export default function NewCampaign() {
  const r = useRouter();
  const searchParams = useSearchParams();

  // File states
  const [sheet, setSheet] = useState<File | null>(null);
  const [docs, setDocs] = useState<File[]>([]);
  const [zip, setZip] = useState<File | null>(null);

  // Campaign & Template states (prefilled if passed from Templates page)
  const [name, setName] = useState(searchParams.get('name') || '');
  const [subject, setSubject] = useState(searchParams.get('subject') || DEFAULT_TEMPLATE.subject);
  const [body, setBody] = useState(searchParams.get('body') || DEFAULT_TEMPLATE.body);

  // Analysis and mapping states
  const [a, setA] = useState<PreviewAnalysis | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [shared, setShared] = useState<string[]>([]);
  const [ok, setOk] = useState(false);

  // Status and error states
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const clearAnalysis = () => {
    setA(null);
    setOk(false);
  };

  // Preview API Call (Form field names sheet, files, zip, mapping preserved exactly)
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
      if (!res.ok) {
        setErr(j.error || 'Preview failed');
        return;
      }
      setA(j as PreviewAnalysis);
      setMapping(j.mapping ?? {});
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Analysis failed');
    } finally {
      setBusy(false);
    }
  }

  // Final Campaign Creation (Form field names sheet, docs, zip, mapping, name, subject, body, confirmedShared, approved preserved exactly)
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
      if (!res.ok) {
        setErr(j.error || 'Campaign creation failed');
        return;
      }
      r.push('/campaigns/' + j.id);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Creation failed');
    } finally {
      setBusy(false);
    }
  }

  const matches: MatchItem[] = a?.matches ?? [];
  const sharedW = matches.filter((m) => m.status === 'SHARED_WARNING');

  // Client-side template validity check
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
    if (!a?.rows?.[i]) return '';
    const row = a.rows[i];
    const m = matches[i];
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

  // Blocked gating logic identical to original specification
  const blocked =
    !!tplErr ||
    !subject.trim() ||
    !body.trim() ||
    !a ||
    a.needsMapping ||
    a.issues.length > 0 ||
    matches.some((m) => m.status === 'MISSING' || m.status === 'AMBIGUOUS') ||
    sharedW.some((m) => !shared.includes(m.recipientEmail));

  const blockReason = (() => {
    if (tplErr) return `Email template syntax error: ${tplErr}`;
    if (!subject.trim()) return 'Email subject is required.';
    if (!body.trim()) return 'Email message body is required.';
    if (!a) return 'Documents must be matched before campaign approval.';
    if (a.needsMapping) return 'Please map Name, Email, and Document Reference columns.';
    if (a.issues && a.issues.length > 0)
      return `${a.issues.length} row validation issue(s) detected in the spreadsheet.`;
    const missing = matches.filter((m) => m.status === 'MISSING').length;
    if (missing > 0)
      return `${missing} recipient(s) are missing corresponding document files. Please upload the required documents.`;
    const ambiguous = matches.filter((m) => m.status === 'AMBIGUOUS').length;
    if (ambiguous > 0)
      return `${ambiguous} recipient(s) matched multiple candidate document files.`;
    const unconfirmedShared = sharedW.filter((m) => !shared.includes(m.recipientEmail)).length;
    if (unconfirmedShared > 0)
      return `${unconfirmedShared} shared document assignment(s) require explicit confirmation.`;
    return '';
  })();

  // Derived step progression
  const step1Done = subject.trim().length > 0 && body.trim().length > 0 && !tplErr;
  const step2Done = Boolean(sheet && (docs.length > 0 || zip));
  const step3Done = Boolean(
    a &&
      !a.needsMapping &&
      a.issues.length === 0 &&
      !matches.some((m) => m.status === 'MISSING' || m.status === 'AMBIGUOUS') &&
      !sharedW.some((m) => !shared.includes(m.recipientEmail))
  );
  const step4Done = step3Done && ok;

  const completedSteps: number[] = [];
  if (step1Done) completedSteps.push(1);
  if (step2Done) completedSteps.push(2);
  if (step3Done) completedSteps.push(3);
  if (step4Done) completedSteps.push(4);

  let currentStep = 1;
  if (!step1Done) currentStep = 1;
  else if (!step2Done) currentStep = 2;
  else if (!step3Done) currentStep = 3;
  else currentStep = 4;

  const totalAttachments = matches.filter((m) => m.status === 'MATCHED' || m.status === 'SHARED_WARNING').length;

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8 space-y-6 lg:space-y-8 pb-32 animate-fade-in relative">
      {/* 1. Hero Card: Matches Campaigns page exact hero gradient and decorative flight trail */}
      <div className="relative rounded-3xl bg-gradient-to-r from-[#f5f3ff] via-[#ede9fe]/60 to-[#fdf2f8]/40 border border-indigo-100/80 p-6 sm:p-8 overflow-hidden shadow-xs">
        {/* Decorative Dotted Flight Trail & Airplane */}
        <div className="absolute right-12 top-6 pointer-events-none hidden md:block">
          <svg width="220" height="90" viewBox="0 0 220 90" fill="none">
            <path
              d="M 10 70 C 60 70, 90 25, 160 30"
              stroke="#a5b4fc"
              strokeWidth="2"
              strokeDasharray="4 4"
              fill="none"
            />
          </svg>
          <div className="absolute right-0 top-2 -rotate-12 animate-float">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-500 flex items-center justify-center text-white shadow-xl shadow-indigo-500/30">
              <Send className="w-7 h-7 fill-white/20 stroke-[2.2]" />
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            {/* Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 border border-indigo-200/80 text-indigo-800 shadow-2xs backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>New Campaign Setup</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Create New Campaign
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-xl leading-relaxed">
              Draft personalized emails, upload recipient spreadsheets, and match 1-to-1 document attachments with verified delivery.
            </p>
          </div>

          {/* Right Ghost Button */}
          <div className="flex items-center gap-3">
            <Link
              href="/campaigns"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 rounded-xl shadow-xs hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
              <span>Back to Campaigns</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Step Progress Stepper */}
      <StepIndicator currentStep={currentStep} completedSteps={completedSteps} />

      {/* Global Error Banner */}
      {err && (
        <div
          role="alert"
          aria-live="polite"
          className="p-5 rounded-2xl bg-[#fee2e2]/60 border border-rose-200 text-rose-800 text-sm flex items-start gap-3.5 shadow-2xs"
        >
          <AlertTriangle className="w-5 h-5 text-[#ef4444] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-rose-950 text-base">Validation Notice</p>
            <p className="mt-0.5 text-rose-800 font-medium">{err}</p>
          </div>
        </div>
      )}

      {/* 1. Compose Card */}
      <ComposeCard
        name={name}
        setName={setName}
        subject={subject}
        setSubject={setSubject}
        body={body}
        setBody={setBody}
        tplErr={tplErr}
      />

      {/* 2. Upload Dropzones Card */}
      <UploadDropzones
        sheet={sheet}
        setSheet={setSheet}
        docs={docs}
        setDocs={setDocs}
        zip={zip}
        setZip={setZip}
        onClearAnalysis={clearAnalysis}
      />

      {/* 3. Column Mapping Card (when preview analysis is active) */}
      {a && (
        <ColumnMappingCard
          analysis={a}
          mapping={mapping}
          setMapping={setMapping}
          onApplyMapping={() => analyze(mapping)}
          busy={busy}
        />
      )}

      {/* 4. Document Matching Results Table & Summary Tiles */}
      {a && !a.needsMapping && (
        <MatchResultsCard
          analysis={a}
          shared={shared}
          setShared={setShared}
          blocked={blocked}
          blockReason={blockReason}
        />
      )}

      {/* 5. Personalized Live Previews */}
      {a && !a.needsMapping && a.rows?.length > 0 && (
        <EmailPreviewsCard analysis={a} preview={preview} />
      )}

      {/* 6. Final Approval & Compliance Card */}
      {a && !a.needsMapping && (
        <ApprovalCard
          totalEmails={a.rows?.length ?? 0}
          totalAttachments={totalAttachments}
          ok={ok}
          setOk={setOk}
          blocked={blocked}
          busy={busy}
          onCreate={create}
        />
      )}

      {/* Sticky Bottom Action Bar */}
      <StickyActionBar
        sheetSelected={Boolean(sheet)}
        docsCount={docs.length}
        hasZip={Boolean(zip)}
        hasAnalysis={Boolean(a)}
        busy={busy}
        onMatch={() => analyze()}
      />
    </div>
  );
}
