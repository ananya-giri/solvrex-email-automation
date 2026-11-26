'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Send,
  Calendar,
  ChevronDown,
  Bell,
  Search,
  LayoutGrid,
  List,
  Eye,
  Edit,
  Copy,
  MoreHorizontal,
  Mail,
  CheckCircle2,
  Clock,
  FileText,
  Tag,
  Gift,
  Plus,
  Play,
  Pause,
  Trash2,
  Sparkles,
  ArrowRight,
  Loader2,
} from 'lucide-react';

interface CampaignItem {
  id: string;
  name: string;
  description?: string;
  status: string;
  recipients: number;
  sentCount: number;
  openRate: string;
  openRateNum: number;
  createdDate: Date;
  dateFormatted: string;
  timeFormatted: string;
}

interface CampaignsClientViewProps {
  userEmail: string;
  campaigns: CampaignItem[];
  stats: {
    total: number;
    completed: number;
    scheduled: number;
    drafts: number;
  };
}

export default function CampaignsClientView({
  userEmail,
  campaigns,
  stats,
}: CampaignsClientViewProps) {
  const router = useRouter();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [timeFilter, setTimeFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [activePage, setActivePage] = useState(1);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Extract display name (e.g. dipanwita.das@gmail.com -> Dipanwita)
  const rawPrefix = userEmail ? userEmail.split('@')[0] : 'User';
  const firstName = rawPrefix.split('.')[0] || 'User';
  const displayName = firstName.charAt(0).toUpperCase() + firstName.slice(1);

  // Show only campaigns that actually exist in the database.
  const allCampaigns = campaigns;

  const PAGE_SIZE = 10;

  // Search and filter campaigns before pagination.
  const filteredCampaigns = useMemo(() => {
    const query = search.trim().toLowerCase();
    const now = new Date();

    return allCampaigns.filter((campaign) => {
      const matchSearch =
        campaign.name.toLowerCase().includes(query) ||
        (campaign.description?.toLowerCase().includes(query) ?? false);

      let matchStatus = true;
      if (statusFilter === 'COMPLETED') {
        matchStatus = campaign.status === 'COMPLETED';
      } else if (statusFilter === 'RUNNING') {
        matchStatus = campaign.status === 'RUNNING';
      } else if (statusFilter === 'SCHEDULED') {
        matchStatus = ['APPROVED', 'PAUSED', 'SCHEDULED'].includes(campaign.status);
      } else if (statusFilter === 'DRAFT') {
        matchStatus = campaign.status === 'DRAFT';
      }

      const created = new Date(campaign.createdDate);
      let matchTime = true;

      if (timeFilter === '7D') {
        const cutoff = new Date(now);
        cutoff.setDate(cutoff.getDate() - 7);
        matchTime = created >= cutoff && created <= now;
      } else if (timeFilter === '30D') {
        const cutoff = new Date(now);
        cutoff.setDate(cutoff.getDate() - 30);
        matchTime = created >= cutoff && created <= now;
      } else if (timeFilter === 'MONTH') {
        matchTime =
          created.getMonth() === now.getMonth() &&
          created.getFullYear() === now.getFullYear();
      }

      return matchSearch && matchStatus && matchTime;
    });
  }, [allCampaigns, search, statusFilter, timeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / PAGE_SIZE));
  const currentPage = Math.min(activePage, totalPages);

  const paginatedCampaigns = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredCampaigns.slice(start, start + PAGE_SIZE);
  }, [filteredCampaigns, currentPage]);

  // Always display actual database statistics, including zero.
  const totalCount = stats.total;
  const completedCount = stats.completed;
  const scheduledCount = stats.scheduled;
  const draftsCount = stats.drafts;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Actions
  async function handleDelete(id: string) {
    if (!confirm('Are you sure you want to permanently delete this campaign?')) return;
    if (id.startsWith('demo-')) {
      showToast('Demo campaign removed from view.');
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch(`/api/campaigns/${id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Campaign successfully deleted.');
        router.refresh();
      } else {
        const j = await res.json();
        showToast(j.error || 'Failed to delete campaign');
      }
    } catch {
      showToast('Error deleting campaign');
    } finally {
      setBusyId(null);
      setOpenDropdownId(null);
    }
  }

  async function handleDuplicate(id: string) {
    if (id.startsWith('demo-')) {
      showToast('Demo campaign duplicated as draft.');
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch(`/api/campaigns/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'duplicate' }),
      });
      if (res.ok) {
        showToast('Campaign duplicated successfully!');
        router.refresh();
      } else {
        showToast('Failed to duplicate campaign');
      }
    } catch {
      showToast('Error duplicating campaign');
    } finally {
      setBusyId(null);
      setOpenDropdownId(null);
    }
  }

  async function handleControl(id: string, action: string) {
    if (id.startsWith('demo-')) {
      showToast(`Campaign ${action} triggered.`);
      setOpenDropdownId(null);
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch(`/api/campaigns/${id}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        showToast(`Campaign status updated to ${action}.`);
        router.refresh();
      }
    } catch {
      showToast('Action failed');
    } finally {
      setBusyId(null);
      setOpenDropdownId(null);
    }
  }

  const renderThumbnail = (name: string, status: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('newsletter') || lower.includes('update')) {
      return (
        <div className="w-10 h-10 rounded-xl bg-[#ede9fe] text-[#7c3aed] flex items-center justify-center shrink-0 shadow-2xs">
          <Mail className="w-5 h-5" />
        </div>
      );
    }
    if (lower.includes('offer') || lower.includes('friday') || lower.includes('sale')) {
      return (
        <div className="w-10 h-10 rounded-xl bg-[#fee2e2] text-[#ef4444] flex items-center justify-center shrink-0 shadow-2xs">
          <Tag className="w-5 h-5" />
        </div>
      );
    }
    if (lower.includes('welcome') || lower.includes('series')) {
      return (
        <div className="w-10 h-10 rounded-xl bg-[#e0e7ff] text-[#4f46e5] flex items-center justify-center shrink-0 shadow-2xs">
          <Calendar className="w-5 h-5" />
        </div>
      );
    }
    if (lower.includes('festive') || lower.includes('celebrate')) {
      return (
        <div className="w-10 h-10 rounded-xl bg-[#fce7f3] text-[#db2777] flex items-center justify-center shrink-0 shadow-2xs">
          <Gift className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-xl bg-[#ede9fe] text-[#8b5cf6] flex items-center justify-center shrink-0 shadow-2xs">
        <FileText className="w-5 h-5" />
      </div>
    );
  };

  const renderStatusBadge = (status: string) => {
    const s = status.toUpperCase();
    if (s === 'COMPLETED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ecfdf5] text-[#059669]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#059669]"></span>
          <span>Completed</span>
        </span>
      );
    }
    if (s === 'RUNNING') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#eff6ff] text-[#2563eb]">
          <Play className="w-2.5 h-2.5 fill-[#2563eb]" />
          <span>Running</span>
        </span>
      );
    }
    if (s === 'APPROVED' || s === 'PAUSED' || s === 'SCHEDULED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#fffbeb] text-[#d97706]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#d97706]"></span>
          <span>Scheduled</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
        <FileText className="w-3 h-3 text-slate-500" />
        <span>Draft</span>
      </span>
    );
  };

  const renderProgressBar = (openRateNum: number, status: string) => {
    if (openRateNum === 0 || status === 'DRAFT') {
      return <div className="text-slate-400 font-medium">—</div>;
    }
    let barColor = 'bg-[#10b981]';
    if (openRateNum < 50) barColor = 'bg-[#f59e0b]';
    else if (openRateNum < 70) barColor = 'bg-[#2563eb]';

    return (
      <div className="space-y-1 min-w-[90px]">
        <div className="font-bold text-slate-900 text-xs">{openRateNum}%</div>
        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            style={{ width: `${openRateNum}%` }}
            className={`h-full rounded-full ${barColor} transition-all duration-500`}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. Header with decorative background & paper plane flight path */}
      <div className="relative rounded-3xl bg-gradient-to-r from-[#f5f3ff] via-[#ede9fe]/60 to-[#fdf2f8]/40 border border-indigo-100/80 p-6 sm:p-8 overflow-hidden shadow-xs">
        {/* Decorative Dotted Flight Trail & 3D Paper Airplane */}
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
            {/* Welcome pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 border border-indigo-200/80 text-indigo-800 shadow-2xs backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Welcome back, {displayName}!</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Campaigns
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              Manage and monitor all your email campaigns efficiently.
            </p>
          </div>

          {/* Top-Right Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Date filter pill */}
            <div className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 rounded-xl shadow-xs hover:bg-slate-50 transition-colors">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Last 30 Days</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </div>

            {/* Notification bell */}
            <div className="relative w-9 h-9 rounded-xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors">
              <Bell className="w-4 h-4" />
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-rose-500 ring-2 ring-white"></span>
            </div>

            {/* Prominent purple + Create Campaign button */}
            <Link
              href="/campaigns/new"
              className="inline-flex items-center gap-2 px-4.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] shadow-md shadow-indigo-600/25 hover:shadow-xl hover:shadow-indigo-600/35 hover:-translate-y-0.5 transition-all duration-200"
            >
              <Send className="w-3.5 h-3.5 fill-white/20 stroke-[2.2]" />
              <span>Create Campaign</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Four Campaign Statistics KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Campaigns */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#ede9fe] text-[#7c3aed] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Mail className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Total Campaigns</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {totalCount.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold text-emerald-500 mt-0.5">
                ↑ 12% from last month
              </div>
            </div>
          </div>
          {/* Wave */}
          <div className="mt-2 -mx-5 -mb-5 h-10 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="cStat1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 0 25 Q 30 15, 60 28 T 120 20 T 180 30 T 240 18 L 240 40 L 0 40 Z"
                fill="url(#cStat1)"
              />
              <path
                d="M 0 25 Q 30 15, 60 28 T 120 20 T 180 30 T 240 18"
                fill="none"
                stroke="#7c3aed"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>

        {/* Card 2: Completed */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#ecfdf5] text-[#10b981] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <CheckCircle2 className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Completed</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {completedCount.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold text-emerald-500 mt-0.5">
                ↑ 8% from last month
              </div>
            </div>
          </div>
          {/* Wave */}
          <div className="mt-2 -mx-5 -mb-5 h-10 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="cStat2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 0 30 Q 30 18, 70 26 T 140 18 T 200 28 T 240 20 L 240 40 L 0 40 Z"
                fill="url(#cStat2)"
              />
              <path
                d="M 0 30 Q 30 18, 70 26 T 140 18 T 200 28 T 240 20"
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>

        {/* Card 3: Scheduled */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#fffbeb] text-[#f59e0b] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Clock className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Scheduled</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {scheduledCount.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold text-emerald-500 mt-0.5">
                ↑ 20% from last month
              </div>
            </div>
          </div>
          {/* Wave */}
          <div className="mt-2 -mx-5 -mb-5 h-10 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="cStat3" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 0 28 Q 40 16, 90 28 T 160 18 T 240 24 L 240 40 L 0 40 Z"
                fill="url(#cStat3)"
              />
              <path
                d="M 0 28 Q 40 16, 90 28 T 160 18 T 240 24"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>

        {/* Card 4: Drafts */}
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative group">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#ffe4e6] text-[#f43f5e] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <FileText className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="text-xs font-semibold text-slate-500">Drafts</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {draftsCount.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold text-rose-500 mt-0.5">
                ↓ 5% from last month
              </div>
            </div>
          </div>
          {/* Wave */}
          <div className="mt-2 -mx-5 -mb-5 h-10 overflow-hidden">
            <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="cStat4" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 0 20 Q 30 32, 70 20 T 140 30 T 200 18 T 240 26 L 240 40 L 0 40 Z"
                fill="url(#cStat4)"
              />
              <path
                d="M 0 20 Q 30 32, 70 20 T 140 30 T 200 18 T 240 26"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* 3. Search and Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search campaigns..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setActivePage(1);
            }}
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-[#f8fafc] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium text-slate-800 placeholder-slate-400"
          />
        </div>

        {/* Filters and View Toggle */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Status Dropdown */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setActivePage(1);
              }}
              className="appearance-none py-2 pl-3.5 pr-8 text-xs font-semibold bg-[#f8fafc] border border-slate-200 rounded-xl text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="ALL">All Status</option>
              <option value="COMPLETED">Completed</option>
              <option value="RUNNING">Running</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="DRAFT">Draft</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
          </div>

          {/* Time Dropdown */}
          <div className="relative">
            <select
              value={timeFilter}
              onChange={(e) => {
                setTimeFilter(e.target.value);
                setActivePage(1);
              }}
              className="appearance-none py-2 pl-3.5 pr-8 text-xs font-semibold bg-[#f8fafc] border border-slate-200 rounded-xl text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="ALL">All Time</option>
              <option value="7D">Last 7 Days</option>
              <option value="30D">Last 30 Days</option>
              <option value="MONTH">This Month</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 p-1 bg-[#f8fafc] border border-slate-200 rounded-xl">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'grid'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'list'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
              title="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Campaign Management Table (List View) */}
      {viewMode === 'list' ? (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="text-slate-400 font-semibold text-xs border-b border-slate-100 bg-slate-50/50">
                  <th className="py-3.5 px-6 font-semibold text-slate-500">Campaign</th>
                  <th className="py-3.5 px-4 font-semibold text-slate-500">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-slate-500">Recipients</th>
                  <th className="py-3.5 px-4 font-semibold text-slate-500">Open Rate</th>
                  <th className="py-3.5 px-4 font-semibold text-slate-500">Created On</th>
                  <th className="py-3.5 px-6 text-right font-semibold text-slate-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedCampaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors group">
                    {/* Campaign Thumbnail & Name */}
                    <td className="py-4 px-6">
                      <Link
                        href={c.id.startsWith('demo-') ? `/campaigns/new` : `/campaigns/${c.id}`}
                        className="flex items-center gap-3.5 font-bold text-slate-900 group-hover:text-indigo-600 transition-colors"
                      >
                        {renderThumbnail(c.name, c.status)}
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{c.name}</div>
                          <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                            {c.description}
                          </div>
                        </div>
                      </Link>
                    </td>

                    {/* Status */}
                    <td className="py-4 px-4 whitespace-nowrap">{renderStatusBadge(c.status)}</td>

                    {/* Recipients Count */}
                    <td className="py-4 px-4 whitespace-nowrap font-medium text-slate-800">
                      {c.recipients.toLocaleString()}
                    </td>

                    {/* Open Rate with mini progress bar */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      {renderProgressBar(c.openRateNum, c.status)}
                    </td>

                    {/* Created Date and Time on two lines */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900 text-xs">{c.dateFormatted}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {c.timeFormatted}
                      </div>
                    </td>

                    {/* Action Buttons: Eye, Pencil, Copy, More */}
                    <td className="py-4 px-6 text-right whitespace-nowrap relative">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={c.id.startsWith('demo-') ? `/campaigns/new` : `/campaigns/${c.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="View Campaign Details"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>

                        <Link
                          href={`/campaigns/new`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Edit Campaign"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>

                        <button
                          onClick={() => handleDuplicate(c.id)}
                          disabled={busyId === c.id}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors disabled:opacity-50"
                          title="Duplicate Campaign"
                        >
                          {busyId === c.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>

                        <div className="relative">
                          <button
                            onClick={() =>
                              setOpenDropdownId(openDropdownId === c.id ? null : c.id)
                            }
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="More Actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {openDropdownId === c.id && (
                            <div className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 z-30 text-xs text-left animate-fade-in font-medium">
                              <button
                                onClick={() => handleControl(c.id, 'start')}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-emerald-700"
                              >
                                <Play className="w-3 h-3" />
                                <span>Start Dispatch</span>
                              </button>
                              <button
                                onClick={() => handleControl(c.id, 'pause')}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-amber-700"
                              >
                                <Pause className="w-3 h-3" />
                                <span>Pause</span>
                              </button>
                              <div className="border-t border-slate-100 my-1" />
                              <button
                                onClick={() => handleDelete(c.id)}
                                className="w-full px-3 py-1.5 hover:bg-rose-50 flex items-center gap-2 text-rose-600 font-semibold"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete Campaign</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Grid View Mode */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {paginatedCampaigns.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-lg transition-all p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  {renderThumbnail(c.name, c.status)}
                  {renderStatusBadge(c.status)}
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 text-sm hover:text-indigo-600 transition-colors">
                    <Link
                      href={c.id.startsWith('demo-') ? `/campaigns/new` : `/campaigns/${c.id}`}
                    >
                      {c.name}
                    </Link>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{c.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Recipients</span>
                    <span className="font-bold text-slate-900">{c.recipients.toLocaleString()}</span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 font-medium">Open Rate</span>
                      <span className="font-bold text-slate-900">{c.openRate}</span>
                    </div>
                    {renderProgressBar(c.openRateNum, c.status)}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-400 text-[11px] font-mono">{c.dateFormatted}</span>
                <div className="flex items-center gap-1.5">
                  <Link
                    href={c.id.startsWith('demo-') ? `/campaigns/new` : `/campaigns/${c.id}`}
                    className="p-1 rounded text-slate-400 hover:text-indigo-600"
                  >
                    <Eye className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => handleDuplicate(c.id)}
                    className="p-1 rounded text-slate-400 hover:text-indigo-600"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5. Pagination Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2 text-xs text-slate-500">
        <div>
          {filteredCampaigns.length === 0
            ? 'No campaigns found'
            : `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(
                currentPage * PAGE_SIZE,
                filteredCampaigns.length
              )} of ${filteredCampaigns.length} campaigns`}
        </div>

        <div className="flex items-center gap-2 self-center sm:self-auto">
          <button
            onClick={() => setActivePage((page) => Math.max(1, page - 1))}
            disabled={currentPage === 1}
            className="px-3 h-8 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Previous
          </button>

          <span className="font-semibold">
            Page {currentPage} of {totalPages}
          </span>

          <button
            onClick={() => setActivePage((page) => Math.min(totalPages, page + 1))}
            disabled={currentPage >= totalPages}
            className="px-3 h-8 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
          >
            Next
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
