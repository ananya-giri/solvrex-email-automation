import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { gmailConfigured } from '@/lib/gmail';
import {
  Settings as SettingsIcon,
  Mail,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Key,
  Database,
  Unlink,
  ExternalLink,
  Layers,
  Radio,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function Settings({
  searchParams,
}: {
  searchParams: { error?: string; connected?: string };
}) {
  const u = await requireUser();
  const acct = await prisma.connectedEmailAccount.findFirst({
    where: { userId: u.id },
    select: { emailAddress: true, createdAt: true },
  });
  const mode = process.env.MAIL_MODE ?? 'mock';
  const dailyLimit = process.env.DAILY_SEND_LIMIT ?? '400';
  const isGmailConfigured = gmailConfigured();

  return (
    <div className="space-y-6 animate-fade-in pb-12 relative w-full">
      {/* 1. Header with decorative background & paper plane flight path */}
      <div className="relative rounded-3xl bg-gradient-to-r from-[#f5f3ff] via-[#ede9fe]/60 to-[#fdf2f8]/40 border border-indigo-100/80 p-6 sm:p-8 overflow-hidden shadow-xs">
        {/* Decorative Dotted Flight Trail & 3D Icon */}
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
              <SettingsIcon className="w-7 h-7 fill-white/20 stroke-[2.2]" />
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 border border-indigo-200/80 text-indigo-800 shadow-2xs backdrop-blur-sm">
            <SettingsIcon className="w-3.5 h-3.5 text-indigo-600" />
            <span>System Configuration</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            System Settings & Integrations
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-xl leading-relaxed">
            Manage your email sending providers, security encryption and daily quotas.
          </p>
        </div>
      </div>

      {/* Feedback Alerts */}
      {searchParams.error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Integration Error</p>
            <p className="text-xs text-rose-700 mt-0.5">{searchParams.error}</p>
          </div>
        </div>
      )}

      {searchParams.connected && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Gmail Connected Successfully</p>
            <p className="text-xs text-emerald-700 mt-0.5">
              Your OAuth refresh tokens are encrypted with AES-256-GCM. Campaigns in Gmail mode will now dispatch through your connected inbox.
            </p>
          </div>
        </div>
      )}

      {/* Grid of Settings Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Gmail Integration Card */}
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center font-bold text-xs">
                  M
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Gmail Integration</h2>
                  <p className="text-xs text-slate-500">Google OAuth 2.0 Provider</p>
                </div>
              </div>
              {acct ? (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Active
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  Not Connected
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Connect your Google Workspace or Gmail account to send authorized emails directly from your real email address.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100">
            {acct ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Connected Account
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5 break-all">
                    {acct.emailAddress}
                  </div>
                </div>
                <form action="/api/gmail/disconnect" method="post">
                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100/80 border border-rose-200 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    <span>Disconnect Gmail Account</span>
                  </button>
                </form>
              </div>
            ) : isGmailConfigured ? (
              <a
                href="/api/gmail/connect"
                className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors shadow-sm flex items-center justify-center gap-2"
              >
                <span>Authorize & Connect Gmail</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> OAuth Configuration Required
                </p>
                <p>
                  Set <code className="bg-amber-100 px-1 rounded">GOOGLE_CLIENT_ID</code> and <code className="bg-amber-100 px-1 rounded">GOOGLE_CLIENT_SECRET</code> in your .env file to enable Gmail dispatches.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 2. Dispatch Engine Mode Card */}
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Radio className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Dispatch Engine Mode</h2>
                  <p className="text-xs text-slate-500">Execution Safety Protocol</p>
                </div>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase border font-mono ${
                mode === 'gmail' 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                {mode}
              </span>
            </div>

            <div className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
              mode === 'gmail'
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : 'bg-amber-50/70 border-amber-200 text-amber-900'
            }`}>
              {mode === 'gmail' ? (
                <>
                  <span className="font-bold block mb-1">Live Dispatch Active:</span>
                  Emails are truly dispatched to recipients once a campaign is reviewed, approved and started.
                </>
              ) : (
                <>
                  <span className="font-bold block mb-1">Simulation Mode Active:</span>
                  No real emails leave this server. All sends and log traces are safely mocked for preview and testing.
                </>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/60 text-xs">
              <span className="text-slate-600 font-medium">Daily Safe Sending Quota:</span>
              <span className="font-bold text-slate-900 font-mono">{dailyLimit} emails/day</span>
            </div>
          </div>
        </div>

        {/* 3. Security & Cryptography Card */}
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Token Cryptography</h2>
              <p className="text-xs text-slate-500">AES-256-GCM Envelope Encryption</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            All OAuth access and refresh credentials stored in the database are encrypted at rest using high-entropy 256-bit keys with authenticated Galois/Counter Mode.
          </p>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-between text-xs">
            <span className="text-slate-600 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Encryption Protocol
            </span>
            <span className="font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-semibold text-[11px]">
              AES-256-GCM
            </span>
          </div>
        </div>

        {/* 4. Database & Infrastructure Card */}
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Neon Cloud PostgreSQL</h2>
              <p className="text-xs text-slate-500">Serverless Database Infrastructure</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Your campaign tables, recipients, idempotency keys and execution log streams are managed with Prisma ORM on high-availability PostgreSQL.
          </p>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-between text-xs">
            <span className="text-slate-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Database Connection
            </span>
            <span className="font-mono text-slate-700 font-medium text-[11px]">
              neondb.ap-southeast-1
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
