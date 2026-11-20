'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Send,
  Plus,
  FileText,
  Settings,
  LogOut,
  Mail,
  ChevronDown,
  Menu,
  X,
  Sparkles,
  ArrowRight,
  GitBranch,
  Zap,
} from 'lucide-react';

interface SidebarProps {
  user: { email: string };
  mailMode?: string;
}

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  // Extract display name (e.g. dipanwita.das@gmail.com -> Dipanwita Das)
  const rawPrefix = user.email ? user.email.split('@')[0] : 'user';
  const parts = rawPrefix.split('.');
  const formattedName = parts
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
  const initials =
    parts.length > 1
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : rawPrefix.slice(0, 2).toUpperCase();

  const navItems = [
    { label: 'Dashboard', href: '/', icon: LayoutDashboard },
    { label: 'Campaigns', href: '/campaigns', icon: Send },
    { label: 'New Campaign', href: '/campaigns/new', icon: Plus },
    { label: 'Inbox Sorter', href: '/sorter', icon: GitBranch },
    { label: 'Automations', href: '/automations', icon: Zap },
    { label: 'Email Templates', href: '/templates', icon: FileText },
    { label: 'Settings', href: '/settings', icon: Settings },
  ];

  const sidebarContent = (
    <div className="relative flex flex-col h-full bg-[#080c1d] text-slate-300 overflow-y-auto select-none border-r border-slate-800/60">
      {/* Decorative subtle dark gradient wave at bottom left */}
      <div className="absolute -bottom-16 -left-16 w-56 h-56 bg-gradient-to-tr from-[#1d2754]/50 to-transparent rounded-full blur-2xl pointer-events-none" />

      {/* Brand Logo */}
      <div className="px-6 py-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30 group-hover:scale-105 transition-all">
            <Mail className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="font-extrabold text-xl text-white tracking-tight leading-none">
              Solvrex
            </div>
            <div className="text-[10px] text-slate-400 font-medium tracking-wide mt-1">
              Email Automation
            </div>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white p-1"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 px-3.5 py-2 space-y-1 z-10">
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          // Exact active states matching the routes
          const isActive =
            (item.label === 'Dashboard' && pathname === '/') ||
            (item.label === 'Campaigns' && pathname.startsWith('/campaigns') && pathname !== '/campaigns/new') ||
            (item.label === 'New Campaign' && pathname === '/campaigns/new') ||
            (item.label === 'Inbox Sorter' && pathname.startsWith('/sorter')) ||
            (item.label === 'Automations' && pathname.startsWith('/automations')) ||
            (item.label === 'Email Templates' && pathname.startsWith('/templates')) ||
            (item.label === 'Settings' && pathname === '/settings');

          return (
            <Link
              key={idx}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white shadow-lg shadow-indigo-600/25 font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
              }`}
            >
              <Icon
                className={`w-4 h-4 transition-transform ${
                  isActive ? 'text-white' : 'text-slate-400'
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Upgrade to Pro Card */}
      <div className="px-3.5 py-3 z-10">
        <div className="relative rounded-2xl bg-gradient-to-b from-[#141b38] to-[#0c1228] border border-indigo-500/20 p-4 text-center overflow-hidden shadow-lg">
          {/* Decorative 3D envelope illustration / badge */}
          <div className="w-12 h-12 mx-auto mb-2 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/30">
            <Mail className="w-6 h-6 fill-white/20" />
          </div>
          <h3 className="text-xs font-bold text-white tracking-wide">Upgrade to Pro</h3>
          <p className="text-[11px] text-slate-400 mt-1 leading-snug">
            Unlock more features and boost your reach.
          </p>
          <button
            onClick={() => setShowUpgradeModal(true)}
            className="mt-3 w-full py-1.5 px-3 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-1"
          >
            <span>Upgrade Now</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Bottom User Profile Section */}
      <div className="p-4 border-t border-slate-800/60 z-10 space-y-2 bg-[#080c1d]/90">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#4f46e5] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-100 block truncate">
                {formattedName}
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                {user.email}
              </span>
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </div>

        <form action="/api/auth" method="post" className="pt-1">
          <input type="hidden" name="mode" value="logout" />
          <button
            type="submit"
            className="flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-rose-400 transition-colors w-full px-1 py-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log out</span>
          </button>
        </form>
      </div>

      {/* Upgrade Modal */}
      {showUpgradeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-sm w-full text-white space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center mx-auto text-white">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-lg font-bold">Solvrex Pro Tier</h3>
              <p className="text-xs text-slate-400 mt-1">
                Unlimited email campaigns, dedicated IP pools, custom SMTP, and AI subject line optimization.
              </p>
            </div>
            <button
              onClick={() => setShowUpgradeModal(false)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-xs shadow-lg transition-all"
            >
              Got it, close
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile Topbar */}
      <div className="lg:hidden flex items-center justify-between p-4 bg-[#080c1d] text-white border-b border-slate-800 sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
            <Mail className="w-4 h-4" />
          </div>
          <span className="font-extrabold text-base tracking-tight">Solvrex</span>
        </div>
        <button
          onClick={() => setMobileOpen(true)}
          className="p-1.5 rounded-lg bg-slate-800 text-slate-200"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 h-screen sticky top-0 shrink-0 border-r border-slate-800/60">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[85vw] h-full shadow-2xl z-10 animate-fade-in">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
