'use client';

import { useState, useEffect } from 'react';
import {
  Zap,
  Mail,
  Tag,
  Share2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Play,
  Pause,
  RefreshCw,
  Copy,
  Check,
  ArrowUpRight,
  Shield,
  Layers,
  Sparkles,
  Info,
  X,
  Send,
  User,
} from 'lucide-react';

interface WorkflowItem {
  key: string;
  name: string;
  description: string;
  status: 'ACTIVE' | 'PAUSED';
  lastRunAt: string | null;
  totalRuns: number;
}

interface LogItem {
  id: string;
  workflowName: string;
  action: string;
  sender: string;
  subject: string | null;
  detail: string | null;
  status: string;
  createdAt: string;
}

export default function AutomationsPage() {
  const [loading, setLoading] = useState(true);
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [counts, setCounts] = useState({
    repliedToday: 0,
    repliedThisWeek: 0,
    labelledToday: 0,
    labelledThisWeek: 0,
    forwardedToday: 0,
    forwardedThisWeek: 0,
    leadsToday: 0,
    leadsThisWeek: 0,
    failedToday: 0,
  });
  const [recentLogs, setRecentLogs] = useState<LogItem[]>([]);
  const [failedLogs, setFailedLogs] = useState<LogItem[]>([]);
  const [copied, setCopied] = useState(false);
  const [showWebhookModal, setShowWebhookModal] = useState(false);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState<string>('/api/webhooks/n8n');
  const [runningEngine, setRunningEngine] = useState(false);
  const [engineMessage, setEngineMessage] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/automations');
      const data = await res.json();
      if (data.success) {
        setWorkflows(data.workflows);
        setCounts(data.counts);
        setRecentLogs(data.recentLogs);
        setFailedLogs(data.failedLogs);
      }
    } catch (err) {
      console.error('Failed to load automation data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setWebhookUrl(`${window.location.origin}/api/webhooks/n8n`);
    }
    fetchData();

    // Background Autonomous Polling: Auto-checks all connected accounts every 30 seconds
    const interval = setInterval(() => {
      fetch('/api/automations/engine', { method: 'POST' })
        .then((res) => res.json())
        .then((data) => {
          if (data?.totalRepliesSent > 0 || data?.totalForwardsSent > 0) {
            fetchData();
          }
        })
        .catch(() => {});
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const runLiveEngine = async () => {
    try {
      setRunningEngine(true);
      setEngineMessage(null);
      const res = await fetch('/api/automations/engine', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setEngineMessage(
          `Processed ${data.totalAccountsProcessed} account(s): ${data.totalRepliesSent} auto-replies, ${data.totalForwardsSent} forwards`
        );
        await fetchData();
      } else {
        setEngineMessage(data.error || 'Engine encountered an issue');
      }
    } catch (err: any) {
      setEngineMessage(err.message || 'Failed to trigger engine');
    } finally {
      setRunningEngine(false);
      setTimeout(() => setEngineMessage(null), 7000);
    }
  };

  const toggleWorkflow = async (key: string, currentStatus: 'ACTIVE' | 'PAUSED') => {
    try {
      setUpdatingKey(key);
      const action = currentStatus === 'ACTIVE' ? 'pause' : 'resume';
      const res = await fetch('/api/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, action }),
      });
      const data = await res.json();
      if (data.success) {
        setWorkflows((prev) =>
          prev.map((w) =>
            w.key === key ? { ...w, status: action === 'pause' ? 'PAUSED' : 'ACTIVE' } : w
          )
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingKey(null);
    }
  };

  const copyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatSender = (sender: string) => {
    if (!sender) return { name: 'Unknown', email: '' };
    if (sender.includes('<')) {
      const parts = sender.split('<');
      return {
        name: parts[0].replace(/"/g, '').trim() || 'Sender',
        email: parts[1].replace('>', '').trim(),
      };
    }
    return { name: sender.split('@')[0], email: sender };
  };

  return (
    <div className="space-y-7 animate-fade-in pb-16 max-w-7xl mx-auto">
      {/* 1. Sleek Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/25">
            <Zap className="w-5 h-5 fill-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Automations Hub
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/60 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse"></span> n8n Cloud
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Live operational monitor for your 4 Gmail automation workflows.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setShowWebhookModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-1.5 shadow-2xs"
          >
            <Shield className="w-3.5 h-3.5 text-indigo-600" />
            Webhook Config
          </button>

          <button
            onClick={runLiveEngine}
            disabled={runningEngine}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-all flex items-center gap-1.5 shadow-sm shadow-emerald-600/25 disabled:opacity-50"
            title="Polls unread mail and executes Auto-Reply and Team Forwarding across all connected Gmail accounts"
          >
            <Zap className={`w-3.5 h-3.5 ${runningEngine ? 'animate-bounce text-amber-300' : 'text-white'}`} />
            {runningEngine ? 'Scanning & Executing...' : 'Run Automation Engine'}
          </button>

          <button
            onClick={fetchData}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-1.5 shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-indigo-600' : 'text-slate-500'}`} />
            Refresh
          </button>

          <a
            href="https://dipa.app.n8n.cloud"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/20 hover:opacity-95 transition-all flex items-center gap-1.5"
          >
            Open n8n
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Engine Status Notification */}
      {engineMessage && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium flex items-center justify-between shadow-2xs animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{engineMessage}</span>
          </div>
          <button
            onClick={() => setEngineMessage(null)}
            className="text-emerald-600 hover:text-emerald-800 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Four KPI Cards with Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Replies Sent */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 tracking-wider uppercase">Replies Sent</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Mail className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{counts.repliedToday}</span>
            <span className="text-xs text-slate-400 font-medium">today</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">This week</span>
            <span className="font-semibold text-slate-700">{counts.repliedThisWeek} total</span>
          </div>
          <div className="absolute -bottom-2 right-0 w-24 h-8 opacity-40 group-hover:opacity-70 transition-opacity pointer-events-none">
            <svg viewBox="0 0 100 30" className="w-full h-full stroke-blue-500 fill-none stroke-2">
              <path d="M 0 20 Q 25 10, 50 18 T 100 12" />
            </svg>
          </div>
        </div>

        {/* Card 2: Emails Labelled */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 tracking-wider uppercase">Emails Labelled</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <Tag className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{counts.labelledToday}</span>
            <span className="text-xs text-slate-400 font-medium">today</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">This week</span>
            <span className="font-semibold text-slate-700">{counts.labelledThisWeek} total</span>
          </div>
          <div className="absolute -bottom-2 right-0 w-24 h-8 opacity-40 group-hover:opacity-70 transition-opacity pointer-events-none">
            <svg viewBox="0 0 100 30" className="w-full h-full stroke-emerald-500 fill-none stroke-2">
              <path d="M 0 24 Q 25 12, 50 20 T 100 14" />
            </svg>
          </div>
        </div>

        {/* Card 3: Forwarded */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 tracking-wider uppercase">Team Forwards</span>
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center font-bold">
              <Share2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{counts.forwardedToday}</span>
            <span className="text-xs text-slate-400 font-medium">today</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">This week</span>
            <span className="font-semibold text-slate-700">{counts.forwardedThisWeek} total</span>
          </div>
          <div className="absolute -bottom-2 right-0 w-24 h-8 opacity-40 group-hover:opacity-70 transition-opacity pointer-events-none">
            <svg viewBox="0 0 100 30" className="w-full h-full stroke-violet-500 fill-none stroke-2">
              <path d="M 0 22 Q 25 15, 50 18 T 100 10" />
            </svg>
          </div>
        </div>

        {/* Card 4: Lead Follow-Ups */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 tracking-wider uppercase">Lead Follow-Ups</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{counts.leadsToday}</span>
            <span className="text-xs text-slate-400 font-medium">today</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">This week</span>
            <span className="font-semibold text-slate-700">{counts.leadsThisWeek} total</span>
          </div>
          <div className="absolute -bottom-2 right-0 w-24 h-8 opacity-40 group-hover:opacity-70 transition-opacity pointer-events-none">
            <svg viewBox="0 0 100 30" className="w-full h-full stroke-amber-500 fill-none stroke-2">
              <path d="M 0 20 Q 25 14, 50 22 T 100 16" />
            </svg>
          </div>
        </div>
      </div>

      {/* 3. Four Gmail Workflows Status Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">4 Core Automations Status</h2>
            <p className="text-xs text-slate-500">Live operational switches. Click Pause or Resume to control workflows.</p>
          </div>
          <span className="text-xs font-medium text-emerald-600 bg-emerald-50 border border-emerald-200/60 px-2.5 py-1 rounded-full flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Synced
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {workflows.map((wf, idx) => {
            const isPaused = wf.status === 'PAUSED';
            const iconMap = [
              <Mail key={1} className="w-4 h-4 text-indigo-600" />,
              <Tag key={2} className="w-4 h-4 text-emerald-600" />,
              <Share2 key={3} className="w-4 h-4 text-violet-600" />,
              <Clock key={4} className="w-4 h-4 text-amber-600" />,
            ];

            return (
              <div
                key={wf.key}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 hover:bg-slate-50/50 -mx-3 px-3 rounded-xl transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-center shrink-0 mt-0.5">
                    {iconMap[idx % 4]}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{wf.name}</span>
                      {!isPaused ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Active
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Paused
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{wf.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-5 self-end sm:self-center">
                  <div className="text-right">
                    <div className="text-xs font-semibold text-slate-800">
                      {wf.lastRunAt
                        ? new Date(wf.lastRunAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : 'Never'}
                    </div>
                    <div className="text-[10px] text-slate-400">Last activity</div>
                  </div>

                  <button
                    onClick={() => toggleWorkflow(wf.key, wf.status)}
                    disabled={updatingKey === wf.key}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs ${
                      !isPaused
                        ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/80'
                        : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80'
                    }`}
                  >
                    {!isPaused ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Resume
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Two Columns: Recent Emails Processed & Failed Runs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Recent Emails Processed (8 Cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">Recent Emails Handled</h2>
              <p className="text-xs text-slate-500">Live incoming email actions handled by automations.</p>
            </div>
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
              {recentLogs.length} logged
            </span>
          </div>

          {recentLogs.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/30">
              <Mail className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700">No automation logs recorded yet</p>
              <p className="text-[11px] text-slate-400 mt-0.5 max-w-sm mx-auto">
                Incoming emails processed by n8n will immediately appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Sender</th>
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3">Workflow</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentLogs.map((log) => {
                    const parsed = formatSender(log.sender);
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-600 font-bold flex items-center justify-center text-[10px] shrink-0">
                              {parsed.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="truncate max-w-[140px]">
                              <div className="font-semibold text-slate-800 truncate" title={parsed.name}>
                                {parsed.name}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate" title={parsed.email}>
                                {parsed.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 max-w-[190px] truncate" title={log.subject || ''}>
                          {log.subject || '(No Subject)'}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-lg bg-indigo-50/80 text-indigo-700 font-medium text-[11px] border border-indigo-100">
                            {log.workflowName}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-lg font-semibold text-[11px] capitalize ${
                              log.action === 'replied'
                                ? 'bg-blue-50 text-blue-700'
                                : log.action === 'labelled'
                                ? 'bg-emerald-50 text-emerald-700'
                                : log.action === 'forwarded'
                                ? 'bg-violet-50 text-violet-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-slate-400 whitespace-nowrap font-medium">
                          {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Errors & System Health (4 Cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-xs">
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">Failed Runs</h2>
            </div>
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                failedLogs.length > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              {failedLogs.length} issues
            </span>
          </div>

          {failedLogs.length === 0 ? (
            <div className="text-center py-10 border border-emerald-100 bg-emerald-50/30 rounded-2xl">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-800">All Automations Healthy</p>
              <p className="text-[11px] text-slate-500 mt-0.5">No failed executions detected.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {failedLogs.map((fl) => (
                <div key={fl.id} className="p-3.5 rounded-xl bg-rose-50 border border-rose-100 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-rose-900">
                    <span>{fl.workflowName}</span>
                    <span className="text-[10px] text-rose-500 font-normal">
                      {new Date(fl.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-rose-700 text-[11px] truncate">Subject: {fl.subject}</p>
                  <p className="text-rose-600 text-[10px] font-mono bg-white/70 p-1.5 rounded border border-rose-100">
                    {fl.detail || 'Execution failure'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. Minimal Elegant Webhook Modal */}
      {showWebhookModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Webhook Sync URL</h3>
              </div>
              <button
                onClick={() => setShowWebhookModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Use this endpoint in your n8n workflows’ <strong>HTTP Request</strong> node to automatically sync
              counts and logs to this dashboard:
            </p>

            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200">
              <input
                readOnly
                value={webhookUrl}
                className="bg-transparent flex-1 text-xs font-mono text-slate-700 outline-none select-all px-2"
              />
              <button
                onClick={copyWebhook}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 shadow-xs"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="text-[11px] text-slate-400 bg-slate-50/80 p-3 rounded-xl border border-slate-100">
              <strong>Method:</strong> POST &nbsp;|&nbsp; <strong>Content-Type:</strong> JSON
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowWebhookModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
