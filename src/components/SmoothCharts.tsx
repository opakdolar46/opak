import React, { useMemo, useState } from 'react';
import { formatIDR, formatNumber, formatShortDate } from '../utils/formatters';

export interface SplineSeries {
  id: string;
  label: string;
  color: string;
  values: number[];
}

interface SmoothSplineChartProps {
  dates: string[];
  series: SplineSeries[];
  valueFormat?: 'currency' | 'kg';
  height?: number;
  emptyMessage?: string;
}

export const BRANCH_COLORS = [
  '#10B981', // Botanical Emerald
  '#F59E0B', // Harvest Amber
  '#0EA5E9', // Crisp Sky
  '#14B8A6', // Deep Teal
  '#FB7185', // Warm Coral
  '#8B5CF6', // Muted Violet
];

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const tension = 0.22;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    let cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    let cp2y = p2.y - (p3.y - p1.y) * tension;

    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    cp1y = Math.max(minY - 8, Math.min(maxY + 8, cp1y));
    cp2y = Math.max(minY - 8, Math.min(maxY + 8, cp2y));

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

export const SmoothSplineChart: React.FC<SmoothSplineChartProps> = ({
  dates,
  series,
  valueFormat = 'currency',
  height = 290,
  emptyMessage = 'Belum ada aktivitas pada rentang tanggal yang dipilih.',
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});

  const visibleSeries = useMemo(
    () => series.filter((s) => !hiddenIds[s.id]),
    [series, hiddenIds]
  );

  const width = 840;
  const pad = { top: 18, right: 20, bottom: 36, left: 66 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = useMemo(() => {
    let m = 0;
    visibleSeries.forEach((s) => {
      s.values.forEach((v) => {
        if (v > m) m = v;
      });
    });
    if (m <= 0) return valueFormat === 'currency' ? 100_000 : 100;
    return m * 1.12;
  }, [visibleSeries, valueFormat]);

  const ticks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      ratio,
      value: maxVal * ratio,
      y: pad.top + plotH - plotH * ratio,
    }));
  }, [maxVal, pad.top, plotH]);

  const getX = (idx: number) => {
    if (dates.length <= 1) return pad.left + plotW / 2;
    return pad.left + (idx / (dates.length - 1)) * plotW;
  };

  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(maxVal, val));
    return pad.top + plotH - (clamped / maxVal) * plotH;
  };

  const formatAxis = (val: number) => {
    if (val === 0) return '0';
    return valueFormat === 'currency'
      ? formatIDR(val, true)
      : `${formatNumber(val, true)}`;
  };

  const formatTooltipVal = (val: number) =>
    valueFormat === 'currency'
      ? formatIDR(val)
      : `${formatNumber(val)} kg`;

  const toggleSeries = (id: string) => {
    setHiddenIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      const remaining = series.filter((s) => !next[s.id]);
      return remaining.length === 0 ? prev : next;
    });
  };

  const labelStep = Math.max(1, Math.ceil(dates.length / 9));

  if (dates.length === 0 || series.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-stone-200 text-xs text-stone-500 dark:border-[#222B26] dark:text-stone-400">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Interactive Legend */}
      <div className="mb-3 flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
        {series.map((s) => {
          const isHidden = Boolean(hiddenIds[s.id]);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => toggleSeries(s.id)}
              className={`inline-flex items-center gap-2 text-xs font-medium transition ${
                isHidden
                  ? 'text-stone-400 line-through opacity-50 dark:text-stone-600'
                  : 'text-stone-700 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none overflow-visible"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            {visibleSeries.map((s) => (
              <linearGradient
                key={`grad-${s.id}`}
                id={`spline-grad-${s.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                <stop offset="85%" stopColor={s.color} stopOpacity="0.02" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          {ticks.map((t, i) => (
            <g key={i}>
              <line
                x1={pad.left}
                y1={t.y}
                x2={width - pad.right}
                y2={t.y}
                stroke="currentColor"
                strokeDasharray="3 4"
                className="text-stone-200 dark:text-[#222B26]"
              />
              <text
                x={pad.left - 10}
                y={t.y + 4}
                textAnchor="end"
                className="fill-stone-400 text-[11px] font-mono-num dark:fill-stone-500"
              >
                {formatAxis(t.value)}
              </text>
            </g>
          ))}

          {dates.map((d, idx) => {
            if (idx % labelStep !== 0 && idx !== dates.length - 1) return null;
            return (
              <text
                key={d}
                x={getX(idx)}
                y={height - 10}
                textAnchor="middle"
                className="fill-stone-400 text-[11px] font-mono-num dark:fill-stone-500"
              >
                {formatShortDate(d)}
              </text>
            );
          })}

          {visibleSeries.map((s) => {
            const pts = dates.map((_, idx) => ({
              x: getX(idx),
              y: getY(s.values[idx] ?? 0),
            }));
            const linePath = buildSmoothPath(pts);
            const baselineY = pad.top + plotH;
            const areaPath =
              pts.length > 0
                ? `${linePath} L ${pts[pts.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${pts[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`
                : '';
            const gradId = `spline-grad-${s.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

            return (
              <g key={s.id}>
                <path d={areaPath} fill={`url(#${gradId})`} />
                <path
                  d={linePath}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {pts.map((pt, idx) => {
                  const isHovered = hoverIdx === idx;
                  return (
                    <circle
                      key={idx}
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 4.5 : 2.5}
                      className="fill-white dark:fill-[#121815]"
                      stroke={s.color}
                      strokeWidth={isHovered ? 2.5 : 1.75}
                    />
                  );
                })}
              </g>
            );
          })}

          {hoverIdx !== null && (
            <line
              x1={getX(hoverIdx)}
              y1={pad.top}
              x2={getX(hoverIdx)}
              y2={pad.top + plotH}
              stroke="#10B981"
              strokeWidth={1}
              strokeDasharray="3 3"
              opacity={0.7}
            />
          )}

          {dates.map((d, idx) => {
            const colWidth = dates.length <= 1 ? plotW : plotW / (dates.length - 1);
            const x = getX(idx) - colWidth / 2;
            return (
              <rect
                key={`hit-${d}`}
                x={Math.max(pad.left, x)}
                y={pad.top}
                width={Math.max(12, colWidth)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
              />
            );
          })}
        </svg>

        {hoverIdx !== null && dates[hoverIdx] && (
          <div
            className="pointer-events-none absolute top-2 z-20 min-w-44 rounded-xl border border-stone-200 bg-white/95 p-3 shadow-lg backdrop-blur-md dark:border-[#222B26] dark:bg-[#0B0F0D]/95"
            style={{
              left:
                hoverIdx > dates.length / 2
                  ? 'auto'
                  : `calc(${((getX(hoverIdx) / width) * 100).toFixed(1)}% + 12px)`,
              right:
                hoverIdx > dates.length / 2
                  ? `calc(${(((width - getX(hoverIdx)) / width) * 100).toFixed(1)}% + 12px)`
                  : 'auto',
            }}
          >
            <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-stone-500 font-mono-num dark:text-stone-400">
              {dates[hoverIdx]}
            </p>
            <div className="space-y-1">
              {visibleSeries.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-4 text-xs"
                >
                  <span className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.label}
                  </span>
                  <span className="font-semibold text-stone-900 font-mono-num dark:text-stone-50">
                    {formatTooltipVal(s.values[hoverIdx] ?? 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface CategoryExpenseItem {
  kategori: string;
  totalRp: number;
  count: number;
}

export const CategoryExpenseBars: React.FC<{
  items: CategoryExpenseItem[];
}> = ({ items }) => {
  if (items.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
        Belum ada catatan pengeluaran pada periode ini.
      </p>
    );
  }

  const maxVal = Math.max(...items.map((i) => i.totalRp), 1);

  return (
    <div className="space-y-3.5">
      {items.slice(0, 6).map((item, idx) => {
        const pct = Math.max(4, (item.totalRp / maxVal) * 100);
        const color = BRANCH_COLORS[idx % BRANCH_COLORS.length];
        return (
          <div key={item.kategori} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-stone-700 dark:text-stone-200">
                {item.kategori}{' '}
                <span className="font-normal text-stone-400">
                  · {item.count}x transaksi
                </span>
              </span>
              <span className="font-semibold text-stone-900 font-mono-num dark:text-stone-100">
                {formatIDR(item.totalRp)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-white/5">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
