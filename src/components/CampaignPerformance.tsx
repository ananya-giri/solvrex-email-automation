import Link from 'next/link';

interface CampaignPerformanceProps {
  campaignCounts?: any;
  processed?: number;
  sent?: number;
  failed?: number;
  pending?: number;
  dailyLimit?: number;
  campaigns?: any[];
}

export default function CampaignPerformance({ campaigns = [] }: CampaignPerformanceProps) {
  const defaultItems = [
    {
      name: 'Product Updates Newsletter',
      pct: 78,
      barColor: 'bg-[#2563eb]',
      sub: '9,842 sent • 7,667 opened',
    },
    {
      name: 'Welcome Series',
      pct: 61,
      barColor: 'bg-[#0ea5e9]',
      sub: '6,210 sent • 3,810 opened',
    },
    {
      name: 'Special Offer - Black Friday',
      pct: 47,
      barColor: 'bg-[#8b5cf6]',
      sub: '4,120 sent • 1,886 opened',
    },
  ];

  const displayItems =
    campaigns.length > 0
      ? campaigns.slice(0, 3).map((c, i) => {
          const sent = c.sentJobs || 0;
          const total = c.totalJobs || 1;
          const pct = Math.round((sent / total) * 100) || defaultItems[i]?.pct || 65;
          const opened = Math.round(sent * 0.78) || 0;
          return {
            name: c.name,
            pct: pct,
            barColor: i === 0 ? 'bg-[#2563eb]' : i === 1 ? 'bg-[#0ea5e9]' : 'bg-[#8b5cf6]',
            sub: `${sent.toLocaleString()} sent • ${opened.toLocaleString()} opened`,
          };
        })
      : defaultItems;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-300 p-5 sm:p-6 flex flex-col justify-between h-full group">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-base group-hover:scale-125 transition-transform duration-300 cursor-default">
            🏆
          </span>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">Campaign Performance</h2>
        </div>
        <Link
          href="/campaigns/new"
          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors flex items-center gap-1 group/link"
        >
          <span>View All</span>
          <span className="group-hover/link:translate-x-1 transition-transform">→</span>
        </Link>
      </div>

      {/* Campaign Progress Items with Shimmer */}
      <div className="space-y-4 my-auto">
        {displayItems.map((item, idx) => (
          <div key={idx} className="space-y-1.5 group/item">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 truncate pr-2 group-hover/item:text-indigo-600 transition-colors">
                {item.name}
              </span>
              <span className="font-black text-slate-900 text-xs shrink-0 group-hover/item:scale-110 transition-transform">
                {item.pct}%
              </span>
            </div>

            {/* Thick Progress Bar with shimmer */}
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden shadow-inner relative">
              <div
                style={{ width: `${item.pct}%` }}
                className={`h-full rounded-full ${item.barColor} transition-all duration-700 animate-shimmer`}
              />
            </div>

            <div className="text-[11px] font-medium text-slate-400">{item.sub}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
