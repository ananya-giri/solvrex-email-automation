'use client';

import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  Mail,
  Tag,
  CheckCircle2,
  AlertCircle,
  Play,
  RotateCw,
  Sparkles,
  Inbox,
  Send,
  HelpCircle,
  CreditCard,
  Target,
  Newspaper,
  Shield,
  Layers,
  ArrowRight,
} from 'lucide-react';

interface SortItem {
  messageId: string;
  subject: string;
  from: string;
  category: 'Leads' | 'Payments' | 'Support' | 'Newsletters' | null;
  matchedKeyword: string | null;
  actionTaken: 'LABEL_ADDED' | 'UNTOUCHED' | 'SKIPPED_ALREADY_LABELED';
  appliedLabel?: string;
  timestamp: string;
}

interface SimulationResult {
  category: string | null;
  matchedKeyword: string | null;
  matchedRule: string | null;
}

export default function SorterPage() {
  const [loading, setLoading] = useState(false);
  const [setupLoading, setSetupLoading] = useState(false);
  const [simLoading, setSimLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Simulation form state
  const [testSubject, setTestSubject] = useState('Enterprise pricing enquiry for 50 seats');
  const [testBody, setTestBody] = useState('Hello team, we are interested in getting a formal quote and pricing for your enterprise plan.');
  const [testFrom, setTestFrom] = useState('prospect@enterprise.com');
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  // History list & Filter
  const [history, setHistory] = useState<SortItem[]>([]);
  const [feedFilter, setFeedFilter] = useState<'ALL' | 'Leads' | 'Payments' | 'Support' | 'Newsletters' | 'Untouched'>('ALL');

  // Load history on mount
  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/sorter/run');
      if (res.ok) {
        const data = await res.json();
        if (data.history) setHistory(data.history);
      }
    } catch {
      // ignore
    }
  };

  const handleRunSorter = async () => {
    setLoading(true);
    setNotification(null);
    try {
      const res = await fetch('/api/sorter/run', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotification({
          type: 'success',
          message: `Sorted ${data.processed} unread incoming emails! Labels applied to matching branches.`,
        });
        if (data.history) setHistory(data.history);
      } else {
        setNotification({ type: 'error', message: data.error || 'Failed to run sorter' });
      }
    } catch (e) {
      setNotification({ type: 'error', message: (e as Error).message });
    } finally {
      setLoading(false);
    }
  };

  const handleSetupLabels = async () => {
    setSetupLoading(true);
    setNotification(null);
    try {
      const res = await fetch('/api/sorter/setup-labels', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotification({ type: 'success', message: data.message });
      } else {
        setNotification({ type: 'error', message: data.error || 'Failed to setup labels' });
      }
    } catch (e) {
      setNotification({ type: 'error', message: (e as Error).message });
    } finally {
      setSetupLoading(false);
    }
  };

  const handleSimulate = async (pushToInbox = false) => {
    setSimLoading(true);
    try {
      const res = await fetch('/api/sorter/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: testSubject,
          content: testBody,
          from: testFrom,
          pushToInbox,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSimResult(data.classification);
        if (pushToInbox) {
          if (data.history) setHistory(data.history);
          if (data.classification?.category) {
            setFeedFilter(data.classification.category);
          }
          setNotification({
            type: 'success',
            message: `Mock email injected and sorted into [${data.classification?.category ?? 'General'}] branch! Check the feed below.`,
          });
        }
      }
    } catch {
      // ignore
    } finally {
      setSimLoading(false);
    }
  };

  // Run simulation preview on form change
  useEffect(() => {
    const timer = setTimeout(() => {
      handleSimulate(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [testSubject, testBody]);

  const applyPreset = (preset: 'Leads' | 'Payments' | 'Support' | 'Newsletters' | 'Fallback') => {
    if (preset === 'Leads') {
      setTestFrom('prospect@enterprise.com');
      setTestSubject('Enterprise pricing enquiry for 50 seats');
      setTestBody('Hello team, we are interested in getting a formal quote and pricing for your enterprise plan.');
      setFeedFilter('Leads');
    } else if (preset === 'Payments') {
      setTestFrom('billing@saasservices.com');
      setTestSubject('Receipt and Invoice #INV-2026-9481 for Monthly Subscription');
      setTestBody('Thank you for your business. Please find attached the receipt and payment invoice for this month.');
      setFeedFilter('Payments');
    } else if (preset === 'Support') {
      setTestFrom('dev.alex@client.net');
      setTestSubject('Need help: API webhook is not working properly');
      setTestBody('Hello team, our webhook endpoint is throwing an error and broken. Please help us fix this issue.');
      setFeedFilter('Support');
    } else if (preset === 'Newsletters') {
      setTestFrom('updates@developer-weekly.org');
      setTestSubject('Developer Weekly Digest: Next.js 15 & AI Agent architectures');
      setTestBody('Welcome to this week newsletter and digest. Click here to unsubscribe.');
      setFeedFilter('Newsletters');
    } else {
      setTestFrom('friend-david@gmail.com');
      setTestSubject('Lunch next Tuesday in Bangalore?');
      setTestBody('Hey, let me know if you are free next Tuesday for lunch!');
      setFeedFilter('Untouched');
    }
  };

  const displayedEmails = history.filter(item => {
    if (feedFilter === 'ALL') return true;
    if (feedFilter === 'Untouched') return !item.category && !item.appliedLabel;
    return item.category === feedFilter || item.appliedLabel === feedFilter;
  });

  return (
    <div className="space-y-6 pb-16 animate-fade-in relative w-full">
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
              <Inbox className="w-7 h-7 fill-white/20 stroke-[2.2]" />
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 border border-indigo-200/80 text-indigo-800 shadow-2xs backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Smart Mail Routing Active</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Inbox Sorter & Mail Routing
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-xl leading-relaxed">
              Monitors unread incoming emails, executes Switch Node keyword routing across Leads, Payments, Support, and Newsletters, and automatically applies Gmail labels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleSetupLabels}
              disabled={setupLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 rounded-2xl shadow-xs hover:bg-slate-50 transition-colors"
            >
              <Tag className={`w-3.5 h-3.5 text-indigo-600 ${setupLoading ? 'animate-spin' : ''}`} />
              <span>{setupLoading ? 'Verifying...' : 'Setup Routing Labels'}</span>
            </button>

            <button
              onClick={handleRunSorter}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] shadow-md shadow-indigo-600/25 hover:shadow-xl hover:shadow-indigo-600/35 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
            >
              <Play className={`w-4 h-4 fill-white ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Sorting Inbound Mail...' : 'Run Sorter Now'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {notification && (
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs sm:text-sm">
            <p>{notification.message}</p>
            {notification.message.includes('Settings') && (
              <a
                href="/settings"
                className="inline-flex items-center gap-1.5 mt-2 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors shadow-xs"
              >
                <span>Go to Settings to Reconnect</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Pipeline Architecture Map */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>Mail Pipeline Architecture</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live representation of Trigger, Switch Node Rules, and Gmail Label Actions.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            5 Routing Branches
          </span>
        </div>

        {/* Visual Pipeline Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Node 1: Pre-requisite */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
            <div className="flex items-center gap-2 text-indigo-600">
              <Tag className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">1. Pre-requisite</span>
            </div>
            <div className="text-xs font-bold text-slate-900">Gmail Labels Setup</div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">Leads</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">Payments</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-800">Support</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-100 text-purple-800">Newsletters</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Verified on connected mailbox.</p>
          </div>

          {/* Node 2: Trigger */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sky-600">
              <Inbox className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">2. Trigger</span>
            </div>
            <div className="text-xs font-bold text-slate-900">Message Received</div>
            <p className="text-xs text-slate-600">
              Scans incoming mail for unread messages without routing labels.
            </p>
            <div className="text-[11px] font-mono text-slate-500 bg-white px-2 py-1 rounded border border-slate-200">
              q: is:unread
            </div>
          </div>

          {/* Node 3: Switch Node */}
          <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200 p-4 space-y-2">
            <div className="flex items-center gap-2 text-indigo-600">
              <GitBranch className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">3. Switch Node</span>
            </div>
            <div className="text-xs font-bold text-slate-900">Routing Rules</div>
            <div className="text-[11px] text-slate-600 space-y-1">
              <div>• <b>Leads:</b> enquiry, pricing, quote, interested</div>
              <div>• <b>Payments:</b> invoice, payment, receipt</div>
              <div>• <b>Support:</b> help, issue, not working</div>
              <div>• <b>Fallback:</b> Left untouched</div>
            </div>
          </div>

          {/* Node 4: Action */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
            <div className="flex items-center gap-2 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">4. Action Node</span>
            </div>
            <div className="text-xs font-bold text-slate-900">Gmail Add Label</div>
            <p className="text-xs text-slate-600">
              Applies the corresponding tag to the email message in Gmail.
            </p>
            <div className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200 font-semibold">
              Zero Manual Sorting Needed
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Switch Node Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Input tester (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>Switch Node Rule Tester & Simulator</span>
              </h3>
              <p className="text-xs text-slate-500">Test how incoming email text routes through the branches.</p>
            </div>
          </div>

          {/* Quick preset selector buttons */}
          <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>One-Click Test Presets (Switch Branch Example):</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('Leads')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-100/70 text-emerald-800 border border-emerald-300 hover:bg-emerald-200 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Target className="w-3 h-3" />
                <span>Test Leads</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('Payments')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-100/70 text-amber-800 border border-amber-300 hover:bg-amber-200 transition-all flex items-center gap-1 cursor-pointer"
              >
                <CreditCard className="w-3 h-3" />
                <span>Test Payments</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('Support')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-100/70 text-rose-800 border border-rose-300 hover:bg-rose-200 transition-all flex items-center gap-1 cursor-pointer"
              >
                <HelpCircle className="w-3 h-3" />
                <span>Test Support</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('Newsletters')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-100/70 text-purple-800 border border-purple-300 hover:bg-purple-200 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Newspaper className="w-3 h-3" />
                <span>Test Newsletters</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('Fallback')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-200 text-slate-800 border border-slate-300 hover:bg-slate-300 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Shield className="w-3 h-3" />
                <span>Test Fallback (Personal)</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">From Email Address</label>
              <input
                type="email"
                value={testFrom}
                onChange={e => setTestFrom(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Email Subject Line</label>
              <input
                type="text"
                value={testSubject}
                onChange={e => setTestSubject(e.target.value)}
                placeholder="e.g. Can you send a quote and pricing?"
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Email Body Content</label>
              <textarea
                rows={3}
                value={testBody}
                onChange={e => setTestBody(e.target.value)}
                placeholder="e.g. We are interested in your solution..."
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => handleSimulate(true)}
                disabled={simLoading}
                className="py-2 px-4 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-all flex items-center gap-1.5 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Inject as Mock Inbound Email</span>
              </button>

              <div className="text-[11px] text-slate-400">
                Type above to see instant rule evaluation.
              </div>
            </div>
          </div>
        </div>

        {/* Right: Switch Node Decision Output (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-indigo-600" />
                <span>Switch Output Branch</span>
              </h3>
              <span className="text-[10px] font-mono text-slate-400">Realtime</span>
            </div>

            <div className="mt-4 space-y-3">
              {simResult ? (
                <>
                  <div
                    className={`p-4 rounded-2xl border text-center space-y-2 transition-all ${
                      simResult.category === 'Leads'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : simResult.category === 'Payments'
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : simResult.category === 'Support'
                        ? 'bg-rose-50 border-rose-300 text-rose-950'
                        : simResult.category === 'Newsletters'
                        ? 'bg-purple-50 border-purple-300 text-purple-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Matched Routing Branch
                    </div>
                    <div className="text-xl font-extrabold flex items-center justify-center gap-2">
                      {simResult.category ? (
                        <>
                          <Tag className="w-5 h-5 text-indigo-600" />
                          <span>Label: {simResult.category}</span>
                        </>
                      ) : (
                        <>
                          <Shield className="w-5 h-5 text-slate-500" />
                          <span>Fallback (Left Untouched)</span>
                        </>
                      )}
                    </div>

                    {simResult.matchedKeyword && (
                      <div className="text-xs">
                        Triggered by keyword:{' '}
                        <code className="px-2 py-0.5 rounded font-mono font-bold bg-white/80 border border-slate-300/60">
                          {simResult.matchedKeyword}
                        </code>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Rule Trigger: </span>
                    {simResult.matchedRule}
                  </div>
                </>
              ) : (
                <div className="p-8 text-center text-xs text-slate-400">Evaluating text...</div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Action: Gmail Add Label</span>
            <span className="font-semibold text-emerald-600">Ready</span>
          </div>
        </div>
      </div>

      {/* Sorted Mail Feed / Activity Log */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Inbox className="w-4 h-4 text-indigo-600" />
              <span>Processed Inbound Mail Feed</span>
            </h3>
            <p className="text-xs text-slate-500">Live feed of sorted emails with applied Gmail labels.</p>
          </div>
          <button
            onClick={fetchHistory}
            className="text-xs text-slate-600 hover:text-slate-900 p-1.5 rounded-lg hover:bg-slate-100 flex items-center gap-1"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {/* Branch Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1 pb-2 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-500 mr-1">Filter by Branch:</span>

          <button
            type="button"
            onClick={() => setFeedFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              feedFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-800'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Emails ({history.length})
          </button>

          <button
            type="button"
            onClick={() => setFeedFilter('Payments')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              feedFilter === 'Payments'
                ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-400'
                : 'bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Payments ({history.filter(i => i.category === 'Payments' || i.appliedLabel === 'Payments').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setFeedFilter('Leads')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              feedFilter === 'Leads'
                ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-400'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Leads ({history.filter(i => i.category === 'Leads' || i.appliedLabel === 'Leads').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setFeedFilter('Support')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              feedFilter === 'Support'
                ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-400'
                : 'bg-rose-50 text-rose-800 border border-rose-200/80 hover:bg-rose-100'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Support ({history.filter(i => i.category === 'Support' || i.appliedLabel === 'Support').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setFeedFilter('Newsletters')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              feedFilter === 'Newsletters'
                ? 'bg-purple-600 text-white shadow-sm ring-2 ring-purple-400'
                : 'bg-purple-50 text-purple-800 border border-purple-200/80 hover:bg-purple-100'
            }`}
          >
            <Newspaper className="w-3.5 h-3.5" />
            <span>Newsletters ({history.filter(i => i.category === 'Newsletters' || i.appliedLabel === 'Newsletters').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setFeedFilter('Untouched')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              feedFilter === 'Untouched'
                ? 'bg-slate-700 text-white shadow-sm ring-2 ring-slate-500'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>General / Untouched ({history.filter(i => !i.category && !i.appliedLabel).length})</span>
          </button>
        </div>

        {history.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Inbox className="w-8 h-8 mx-auto text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">No emails sorted yet in this session.</p>
            <p className="text-[11px] text-slate-400">Click &apos;Run Sorter Now&apos; above to check incoming unread messages.</p>
          </div>
        ) : displayedEmails.length === 0 ? (
          <div className="p-8 text-center text-slate-400 space-y-2 bg-slate-50/70 rounded-2xl border border-dashed border-slate-200 my-2">
            <p className="text-xs font-semibold text-slate-700">No emails in &quot;{feedFilter}&quot; branch yet.</p>
            <button
              type="button"
              onClick={() => setFeedFilter('ALL')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
            >
              View all sorted emails ({history.length})
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayedEmails.map((item, idx) => (
              <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 px-2 rounded-xl transition-colors">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate max-w-sm">
                      {item.subject}
                    </span>
                    {item.category ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.category === 'Leads'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.category === 'Payments'
                            ? 'bg-amber-100 text-amber-800'
                            : item.category === 'Support'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-purple-100 text-purple-800'
                        }`}
                      >
                        {item.category}
                      </span>
                    ) : item.appliedLabel ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                        {item.appliedLabel}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                        Untouched (General Mail)
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span>From: {item.from}</span>
                    {item.matchedKeyword && (
                      <>
                        <span>•</span>
                        <span>Matched &apos;{item.matchedKeyword}&apos;</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      item.actionTaken === 'LABEL_ADDED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : item.actionTaken === 'SKIPPED_ALREADY_LABELED'
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.actionTaken === 'LABEL_ADDED'
                      ? `Labeled +${item.appliedLabel}`
                      : item.actionTaken === 'SKIPPED_ALREADY_LABELED'
                      ? (item.appliedLabel ? `Already Labeled: ${item.appliedLabel}` : 'Already Labeled')
                      : 'Untouched (General Mail)'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
