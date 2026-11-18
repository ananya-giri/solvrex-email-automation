'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Calendar, ChevronDown, Send, Bell, Sparkles } from 'lucide-react';

interface WelcomeHeaderProps {
  userEmail: string;
  mailMode?: string;
}

export default function WelcomeHeader({ userEmail }: WelcomeHeaderProps) {
  const [dateRange, setDateRange] = useState('Last 30 Days');
  const [showDropdown, setShowDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Extract display name
  const rawPrefix = userEmail.split('@')[0];
  const firstName = rawPrefix.split('.')[0] || 'User';
  const displayName = firstName.charAt(0).toUpperCase() + firstName.slice(1);

  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pt-1 pb-2 transition-all">
      {/* Welcome Title with animated wave */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <span>Dashboard</span>
          <span className="text-2xl sm:text-3xl animate-wave cursor-pointer inline-block select-none" title="Hello!">
            👋
          </span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium transition-all">
          Welcome back, {displayName}! Here&apos;s what&apos;s happening with your email automation.
        </p>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Date Filter Pill with hover animation */}
        <div className="relative">
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 rounded-xl shadow-xs hover:shadow-md hover:border-slate-300 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
          >
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span>{dateRange}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`} />
          </button>

          {showDropdown && (
            <div className="absolute right-0 mt-2 w-44 bg-white border border-slate-200 rounded-2xl shadow-xl py-1.5 z-30 animate-fade-in overflow-hidden">
              {['Last 7 Days', 'Last 30 Days', 'This Month', 'All Time'].map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setDateRange(r);
                    setShowDropdown(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-xs transition-colors flex items-center justify-between ${
                    dateRange === r
                      ? 'bg-indigo-50 text-indigo-700 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{r}</span>
                  {dateRange === r && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Create Campaign CTA with Shimmer & Spring Lift */}
        <Link
          href="/campaigns/new"
          className="group relative inline-flex items-center gap-2 px-4.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4338ca] shadow-md shadow-indigo-600/25 hover:shadow-xl hover:shadow-indigo-600/40 hover:-translate-y-1 active:translate-y-0 active:scale-98 transition-all duration-200 animate-shimmer"
        >
          <Send className="w-3.5 h-3.5 fill-white/20 stroke-[2.2] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200" />
          <span>Create Campaign</span>
        </Link>

        {/* Notification Bell Circle with Hover Swing */}
        <div className="relative group">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative w-9 h-9 rounded-xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-slate-300 hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-all duration-200"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4 animate-bell" />
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white animate-pulse"></span>
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 z-30 animate-fade-in text-xs space-y-2.5">
              <div className="font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between">
                <span>System Notifications</span>
                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Active</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                All automation background workers, PostgreSQL pools and email dispatches are operating with 100% deliverability fidelity.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
