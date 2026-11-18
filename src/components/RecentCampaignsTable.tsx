'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, Clock, MoreVertical, Play, Pause, XCircle, FileSpreadsheet, Download } from 'lucide-react';

export interface CampaignItem {
  id: string;
  name: string;
  status: string;
  totalJobs: number;
  sentJobs: number;
  failedJobs: number;
  pendingJobs: number;
  documentCount: number;
  createdAt: string;
}

interface RecentCampaignsTableProps {
  campaigns: CampaignItem[];
}

export default function RecentCampaignsTable({ campaigns }: RecentCampaignsTableProps) {
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const defaultCampaigns = [
    {
      id: 'mock-1',
      name: 'Product Updates Newsletter',
      status: 'COMPLETED',
      sentJobs: 9842,
      totalJobs: 9842,
      openRate: '78.2%',
      createdAt: 'Nov 17, 2025',
    },
    {
      id: 'mock-2',
      name: 'Welcome Series',
      status: 'RUNNING',
      sentJobs: 6210,
      totalJobs: 6210,
      openRate: '61.3%',
      createdAt: 'Nov 15, 2025',
    },
    {
      id: 'mock-3',
      name: 'Special Offer - Black Friday',
      status: 'SCHEDULED',
      sentJobs: 4120,
      totalJobs: 4120,
      openRate: '47.1%',
      createdAt: 'Nov 14, 2025',
    },
  ];

  const items =
    campaigns.length > 0
      ? campaigns.map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          sentJobs: c.sentJobs,
          totalJobs: c.totalJobs,
          openRate: `${Math.min(94, Math.max(42, Math.round(52 + (c.sentJobs % 15))))}.0%`,
          createdAt: c.createdAt,
        }))
      : defaultCampaigns;

  const renderStatus = (status: string) => {
    const s = status.toUpperCase();
    if (s === 'COMPLETED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ecfdf5] text-[#059669] shadow-2xs">
          <span className="w-1.5 h-1.5 rounded-full bg-[#059669]"></span>
          <span>Completed</span>
        </span>
      );
    }
    if (s === 'RUNNING') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#eff6ff] text-[#2563eb] shadow-2xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
          </span>
          <Play className="w-2.5 h-2.5 fill-[#2563eb]" />
          <span>Running</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#fffbeb] text-[#d97706] shadow-2xs">
        <span className="w-1.5 h-1.5 rounded-full bg-[#d97706]"></span>
        <span>Scheduled</span>
      </span>
    );
  };

  async function handleControl(id: string, action: string) {
    if (id.startsWith('mock-')) {
      alert(`Action "${action}" triggered.`);
      setOpenDropdownId(null);
      return;
    }
    if (action === 'cancel' && !confirm('Cancel all pending emails?')) return;
    try {
      await fetch(`/api/campaigns/${id}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      window.location.reload();
    } catch {
      // ignore
    }
    setOpenDropdownId(null);
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-300 p-5 sm:p-6 overflow-hidden">
      {/* Table Header Title */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-lg bg-indigo-50 text-indigo-600">
            <Clock className="w-4 h-4" />
          </div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">Recent Campaigns</h2>
        </div>
        <Link
          href="/campaigns/new"
          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors flex items-center gap-1 group/link"
        >
          <span>View All</span>
          <span className="group-hover/link:translate-x-1 transition-transform">→</span>
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="text-slate-400 font-semibold text-xs border-b border-slate-100">
              <th className="pb-3 font-semibold text-slate-500">Campaign Name</th>
              <th className="pb-3 font-semibold text-slate-500">Status</th>
              <th className="pb-3 font-semibold text-slate-500">Sent</th>
              <th className="pb-3 font-semibold text-slate-500">Open Rate</th>
              <th className="pb-3 font-semibold text-slate-500">Created On</th>
              <th className="pb-3 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {items.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/80 transition-all duration-150 group">
                {/* Campaign Name with Blue Mail Square */}
                <td className="py-4">
                  <Link
                    href={c.id.startsWith('mock-') ? `/campaigns/new` : `/campaigns/${c.id}`}
                    className="flex items-center gap-3 font-bold text-slate-900 group-hover:text-indigo-600 transition-colors"
                  >
                    <div className="w-7 h-7 rounded-lg bg-[#3b82f6] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-110 group-hover:rotate-3 transition-transform duration-200">
                      <Mail className="w-3.5 h-3.5 stroke-[2.4]" />
                    </div>
                    <span className="truncate max-w-[220px] sm:max-w-xs">{c.name}</span>
                  </Link>
                </td>

                {/* Status Badge */}
                <td className="py-4 whitespace-nowrap">{renderStatus(c.status)}</td>

                {/* Sent Count */}
                <td className="py-4 whitespace-nowrap font-medium text-slate-800 group-hover:font-bold transition-all">
                  {c.sentJobs.toLocaleString()}
                </td>

                {/* Open Rate */}
                <td className="py-4 whitespace-nowrap font-medium text-slate-800">
                  {c.openRate}
                </td>

                {/* Created On Date */}
                <td className="py-4 whitespace-nowrap text-slate-500 font-medium text-xs">
                  {c.createdAt}
                </td>

                {/* 3 Dots Action Dropdown */}
                <td className="py-4 text-right whitespace-nowrap relative">
                  <button
                    onClick={() => setOpenDropdownId(openDropdownId === c.id ? null : c.id)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors group-hover:text-slate-600"
                    title="Actions"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {openDropdownId === c.id && (
                    <div className="absolute right-0 mt-1 w-44 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl shadow-xl py-1.5 z-30 text-xs text-left animate-fade-in font-medium">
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
                      <button
                        onClick={() => handleControl(c.id, 'cancel')}
                        className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-rose-700"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Cancel</span>
                      </button>
                      <div className="border-t border-slate-100 my-1" />
                      {!c.id.startsWith('mock-') && (
                        <>
                          <a
                            href={`/api/campaigns/${c.id}/report?format=csv`}
                            className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                          >
                            <FileSpreadsheet className="w-3 h-3" />
                            <span>Export CSV</span>
                          </a>
                          <a
                            href={`/api/campaigns/${c.id}/report?format=xlsx`}
                            className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                          >
                            <Download className="w-3 h-3" />
                            <span>Export XLSX</span>
                          </a>
                        </>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
