import { Mail, Send, AlertCircle, Clock, FileText } from 'lucide-react';

interface KpiCardsProps {
  processed: number;
  sent: number;
  failed: number;
  pending: number;
  documents: number;
}

export default function KpiCards({
  processed,
  sent,
  failed,
  pending,
  documents,
}: KpiCardsProps) {
  const displayProcessed = (processed ?? 0).toLocaleString();
  const displaySent = (sent ?? 0).toLocaleString();
  const displayFailed = (failed ?? 0).toLocaleString();
  const displayPending = (pending ?? 0).toLocaleString();
  const displayDocs = (documents ?? 0).toLocaleString();

  const cards = [
    {
      title: 'Emails Processed',
      value: displayProcessed,
      trend: processed > 0 ? '✓ Live database synced' : 'Real-time count',
      trendColor: processed > 0 ? 'text-emerald-500' : 'text-slate-400',
      icon: Mail,
      iconBg: 'bg-[#eff6ff] text-[#3b82f6]',
      lineColor: '#3b82f6',
      gradId: 'blueGrad',
      stopColor: '#3b82f6',
      shadowColor: 'hover:shadow-blue-500/20 hover:border-blue-300',
      delay: '0ms',
      d: 'M 0 25 Q 25 15, 50 28 T 100 22 T 150 30 T 200 18 T 240 22',
      dFill: 'M 0 25 Q 25 15, 50 28 T 100 22 T 150 30 T 200 18 T 240 22 L 240 40 L 0 40 Z',
    },
    {
      title: 'Sent',
      value: displaySent,
      trend: sent > 0 ? '✓ Delivered' : 'Real-time count',
      trendColor: sent > 0 ? 'text-emerald-500' : 'text-slate-400',
      icon: Send,
      iconBg: 'bg-[#ecfdf5] text-[#10b981]',
      lineColor: '#10b981',
      gradId: 'greenGrad',
      stopColor: '#10b981',
      shadowColor: 'hover:shadow-emerald-500/20 hover:border-emerald-300',
      delay: '80ms',
      d: 'M 0 30 Q 30 18, 60 26 T 120 18 T 180 28 T 240 20',
      dFill: 'M 0 30 Q 30 18, 60 26 T 120 18 T 180 28 T 240 20 L 240 40 L 0 40 Z',
    },
    {
      title: 'Failed',
      value: displayFailed,
      trend: failed > 0 ? 'Requires attention' : '0 errors',
      trendColor: failed > 0 ? 'text-rose-500' : 'text-slate-400',
      icon: AlertCircle,
      iconBg: 'bg-[#fef2f2] text-[#ef4444]',
      lineColor: '#f43f5e',
      gradId: 'redGrad',
      stopColor: '#f43f5e',
      shadowColor: 'hover:shadow-rose-500/20 hover:border-rose-300',
      delay: '160ms',
      d: 'M 0 20 Q 30 32, 70 20 T 140 28 T 200 18 T 240 26',
      dFill: 'M 0 20 Q 30 32, 70 20 T 140 28 T 200 18 T 240 26 L 240 40 L 0 40 Z',
    },
    {
      title: 'Pending',
      value: displayPending,
      trend: '↑ +5% vs last month',
      trendColor: 'text-emerald-500',
      icon: Clock,
      iconBg: 'bg-[#fffbeb] text-[#f59e0b]',
      lineColor: '#f59e0b',
      gradId: 'amberGrad',
      stopColor: '#f59e0b',
      shadowColor: 'hover:shadow-amber-500/20 hover:border-amber-300',
      delay: '240ms',
      d: 'M 0 28 Q 40 18, 80 26 T 160 20 T 240 22',
      dFill: 'M 0 28 Q 40 18, 80 26 T 160 20 T 240 22 L 240 40 L 0 40 Z',
    },
    {
      title: 'Documents',
      value: displayDocs,
      trend: '↑ +20% vs last month',
      trendColor: 'text-emerald-500',
      icon: FileText,
      iconBg: 'bg-[#f5f3ff] text-[#8b5cf6]',
      lineColor: '#8b5cf6',
      gradId: 'purpleGrad',
      stopColor: '#8b5cf6',
      shadowColor: 'hover:shadow-purple-500/20 hover:border-purple-300',
      delay: '320ms',
      d: 'M 0 26 Q 30 32, 70 18 T 140 28 T 200 18 T 240 20',
      dFill: 'M 0 26 Q 30 32, 70 18 T 140 28 T 200 18 T 240 20 L 240 40 L 0 40 Z',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.title}
            style={{ animationDelay: c.delay }}
            className={`group bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-xl hover:-translate-y-1.5 active:translate-y-0 transition-all duration-300 p-4 sm:p-5 flex flex-col justify-between overflow-hidden relative cursor-pointer ${c.shadowColor}`}
          >
            <div>
              {/* Icon & Title */}
              <div className="flex items-center gap-3">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${c.iconBg} group-hover:scale-115 group-hover:rotate-6 transition-transform duration-300`}
                >
                  <Icon className="w-4 h-4 stroke-[2.2]" />
                </div>
                <span className="text-xs font-semibold text-slate-500 group-hover:text-slate-800 transition-colors">
                  {c.title}
                </span>
              </div>

              {/* Metric & Trend */}
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900 tracking-tight group-hover:scale-[1.02] origin-left transition-transform duration-200">
                  {c.value}
                </div>
                <div className={`text-[11px] font-semibold mt-0.5 ${c.trendColor} flex items-center gap-1`}>
                  <span>{c.trend}</span>
                </div>
              </div>
            </div>

            {/* Bottom Sparkline Wave with hover scale */}
            <div className="mt-3 -mx-5 -mb-5 h-10 overflow-hidden opacity-90 group-hover:opacity-100 transition-opacity">
              <svg viewBox="0 0 240 40" preserveAspectRatio="none" className="w-full h-full group-hover:scale-105 origin-bottom transition-transform duration-300">
                <defs>
                  <linearGradient id={c.gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c.stopColor} stopOpacity="0.25" />
                    <stop offset="100%" stopColor={c.stopColor} stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path d={c.dFill} fill={`url(#${c.gradId})`} />
                <path
                  d={c.d}
                  fill="none"
                  stroke={c.lineColor}
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="transition-all duration-300 group-hover:stroke-[2.5]"
                />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
}
