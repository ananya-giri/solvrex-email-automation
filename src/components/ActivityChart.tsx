'use client';

import { useState } from 'react';
import { BarChart2 } from 'lucide-react';

export interface DailyDataPoint {
  date: string;
  label: string;
  sent: number;
  opened: number;
  clicked: number;
}

interface ActivityChartProps {
  initialData?: DailyDataPoint[];
}

export default function ActivityChart({ initialData }: ActivityChartProps) {
  const [activeRange, setActiveRange] = useState<'7D' | '30D' | '90D'>('7D');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const dates = initialData && initialData.length > 0
    ? initialData.map((d) => d.label)
    : ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Today'];

  const sentValues = initialData && initialData.length > 0
    ? initialData.map((d) => d.sent)
    : [0, 0, 0, 0, 0, 0, 0];

  const openedValues = initialData && initialData.length > 0
    ? initialData.map((d) => d.opened)
    : [0, 0, 0, 0, 0, 0, 0];

  const clickedValues = initialData && initialData.length > 0
    ? initialData.map((d) => d.clicked)
    : [0, 0, 0, 0, 0, 0, 0];

  const width = 640;
  const height = 220;
  const padLeft = 35;
  const padRight = 20;
  const padTop = 15;
  const padBottom = 30;

  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  
  const highest = Math.max(...sentValues, ...openedValues, ...clickedValues, 0);
  const maxVal = highest > 0 ? Math.max(10, Math.ceil(highest * 1.3)) : 10;

  const getPt = (val: number, idx: number) => {
    const x = padLeft + (idx / (dates.length - 1)) * chartW;
    const y = padTop + chartH - (val / maxVal) * chartH;
    return { x, y };
  };

  const makeCurve = (vals: number[]) => {
    const pts = vals.map((v, i) => getPt(v, i));
    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return path;
  };

  const yTicks = [
    { label: maxVal >= 1000 ? `${Math.round(maxVal / 1000)}k` : `${maxVal}`, val: maxVal },
    { label: maxVal >= 1000 ? `${Math.round((maxVal * 0.75) / 1000)}k` : `${Math.round(maxVal * 0.75)}`, val: Math.round(maxVal * 0.75) },
    { label: maxVal >= 1000 ? `${Math.round((maxVal * 0.5) / 1000)}k` : `${Math.round(maxVal * 0.5)}`, val: Math.round(maxVal * 0.5) },
    { label: maxVal >= 1000 ? `${Math.round((maxVal * 0.25) / 1000)}k` : `${Math.round(maxVal * 0.25)}`, val: Math.round(maxVal * 0.25) },
    { label: '0', val: 0 },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-lg transition-all duration-300 p-5 sm:p-6 flex flex-col justify-between h-full group">
      {/* Top Header with Title, Legend & Range Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        {/* Title */}
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-lg bg-indigo-50 text-indigo-600 group-hover:scale-110 transition-transform">
            <BarChart2 className="w-4 h-4" />
          </div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">Email Activity</h2>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
          <div className="flex items-center gap-1.5 hover:text-slate-900 cursor-pointer transition-colors">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb] shadow-xs"></span>
            <span>Sent</span>
          </div>
          <div className="flex items-center gap-1.5 hover:text-slate-900 cursor-pointer transition-colors">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] shadow-xs"></span>
            <span>Opened</span>
          </div>
          <div className="flex items-center gap-1.5 hover:text-slate-900 cursor-pointer transition-colors">
            <span className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6] shadow-xs"></span>
            <span>Clicked</span>
          </div>
        </div>

        {/* Time Tabs */}
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-xl">
          {(['7D', '30D', '90D'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setActiveRange(r)}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition-all duration-200 ${
                activeRange === r
                  ? 'bg-[#3730a3] text-white shadow-xs scale-102'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Chart */}
      <div className="relative w-full overflow-hidden pt-2">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none overflow-visible">
          {/* Horizontal Dashed Grid Lines */}
          {yTicks.map((t) => {
            const y = padTop + chartH - (t.val / maxVal) * chartH;
            return (
              <g key={t.label}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="sans-serif"
                  fontWeight="500"
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          {/* Active Hover Crosshair Line */}
          {hoveredIdx !== null && (
            <line
              x1={getPt(0, hoveredIdx).x}
              y1={padTop}
              x2={getPt(0, hoveredIdx).x}
              y2={padTop + chartH}
              stroke="#cbd5e1"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              className="animate-fade-in"
            />
          )}

          {/* Animated Curves */}
          <path
            d={makeCurve(sentValues)}
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="animate-draw-line"
          />
          <path
            d={makeCurve(openedValues)}
            fill="none"
            stroke="#10b981"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="animate-draw-line-delay-1"
          />
          <path
            d={makeCurve(clickedValues)}
            fill="none"
            stroke="#8b5cf6"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="animate-draw-line-delay-2"
          />

          {/* Points & X-Axis Labels */}
          {dates.map((dateStr, i) => {
            const pSent = getPt(sentValues[i], i);
            const pOpened = getPt(openedValues[i], i);
            const pClicked = getPt(clickedValues[i], i);
            const isHovered = hoveredIdx === i;

            return (
              <g key={dateStr}>
                {/* Invisible hover slice */}
                <rect
                  x={pSent.x - chartW / dates.length / 2}
                  y={padTop}
                  width={chartW / dates.length}
                  height={chartH}
                  fill="transparent"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                />

                {/* Sent point */}
                <circle
                  cx={pSent.x}
                  cy={pSent.y}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#2563eb"
                  stroke="#ffffff"
                  strokeWidth={isHovered ? 2 : 1.5}
                  className="transition-all duration-200 pointer-events-none"
                />
                {/* Opened point */}
                <circle
                  cx={pOpened.x}
                  cy={pOpened.y}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth={isHovered ? 2 : 1.5}
                  className="transition-all duration-200 pointer-events-none"
                />
                {/* Clicked point */}
                <circle
                  cx={pClicked.x}
                  cy={pClicked.y}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#8b5cf6"
                  stroke="#ffffff"
                  strokeWidth={isHovered ? 2 : 1.5}
                  className="transition-all duration-200 pointer-events-none"
                />

                {/* X axis date */}
                <text
                  x={pSent.x}
                  y={height - 6}
                  textAnchor="middle"
                  fill={isHovered ? '#0f172a' : '#94a3b8'}
                  fontSize="10"
                  fontFamily="sans-serif"
                  fontWeight={isHovered ? 'bold' : '500'}
                  className="transition-colors"
                >
                  {dateStr}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Overlay */}
        {hoveredIdx !== null && (
          <div
            className="absolute top-2 pointer-events-none z-20 shadow-xl rounded-xl border border-slate-700/80 bg-slate-900/95 text-white p-2.5 text-xs backdrop-blur-md animate-fade-in"
            style={{
              left: `${Math.min(Math.max(12, (getPt(0, hoveredIdx).x / width) * 100), 85)}%`,
              transform: 'translateX(-50%)',
            }}
          >
            <div className="font-bold text-slate-300 border-b border-slate-700/80 pb-1 mb-1 text-[11px]">
              {dates[hoveredIdx]}
            </div>
            <div className="space-y-0.5 text-[11px]">
              <div className="flex items-center justify-between gap-3 text-blue-400">
                <span>Sent:</span>
                <span className="font-bold">{sentValues[hoveredIdx].toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-emerald-400">
                <span>Opened:</span>
                <span className="font-bold">{openedValues[hoveredIdx].toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-purple-400">
                <span>Clicked:</span>
                <span className="font-bold">{clickedValues[hoveredIdx].toLocaleString()}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
