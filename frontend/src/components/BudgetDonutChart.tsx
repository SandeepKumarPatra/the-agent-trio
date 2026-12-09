import { useState } from 'react';
import { motion } from 'framer-motion';
import type { CurrencyCode } from '../types';
import { formatCurrency } from '../utils/formatters';

interface BudgetDonutChartProps {
  categoryTotals: Array<[string, number]>;
  totalAmount: number;
  currency: CurrencyCode;
}

const SLICE_PALETTE = [
  '#818cf8', // indigo-400
  '#22d3ee', // cyan-400
  '#34d399', // emerald-400
  '#fbbf24', // amber-400
  '#a78bfa', // violet-400
  '#fb7185', // rose-400
  '#38bdf8', // sky-400
  '#fb923c', // orange-400
];

export function BudgetDonutChart({
  categoryTotals,
  totalAmount,
  currency,
}: BudgetDonutChartProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const safeTotal = totalAmount > 0 ? totalAmount : categoryTotals.reduce((s, [, v]) => s + v, 0) || 1;
  const size = 192;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const slices = categoryTotals.map(([category, amount], idx) => {
    const fraction = Math.max(0, amount / safeTotal);
    const startFraction = cumulativeFraction;
    cumulativeFraction += fraction;
    const color = SLICE_PALETTE[idx % SLICE_PALETTE.length];
    const percent = fraction * 100;
    return {
      category,
      amount,
      fraction,
      percent,
      startFraction,
      color,
    };
  });

  const activeSlice = slices.find((s) => s.category === hoveredCategory) ?? null;

  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/65 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Category Allocation Breakdown
        </h3>
        <span className="font-mono text-[11px] text-zinc-400">
          {slices.length} categor{slices.length === 1 ? 'y' : 'ies'}
        </span>
      </div>

      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
        {/* Animated SVG Donut */}
        <div className="flex justify-center md:col-span-5 lg:col-span-4">
          <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="rgba(39, 39, 42, 0.85)"
                strokeWidth={strokeWidth}
              />

              {slices.map((slice, idx) => {
                const segLength = slice.fraction * circumference;
                const gap = slices.length > 1 ? Math.min(3, segLength * 0.15) : 0;
                const visibleLength = Math.max(0, segLength - gap);
                const rotationDeg = slice.startFraction * 360;
                const isHovered = hoveredCategory === slice.category;
                const isDimmed = hoveredCategory !== null && !isHovered;

                return (
                  <motion.circle
                    key={slice.category}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                    strokeLinecap="butt"
                    strokeDasharray={`${visibleLength} ${circumference}`}
                    transform={`rotate(${rotationDeg} ${size / 2} ${size / 2})`}
                    initial={{ pathLength: 0, opacity: 0.3 }}
                    animate={{
                      pathLength: 1,
                      opacity: isDimmed ? 0.35 : 1,
                    }}
                    transition={{
                      pathLength: { duration: 0.7, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] },
                      opacity: { duration: 0.2 },
                    }}
                    onMouseEnter={() => setHoveredCategory(slice.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    className="cursor-pointer transition-all"
                    style={{
                      filter: isHovered ? `drop-shadow(0 0 8px ${slice.color}88)` : undefined,
                    }}
                  />
                );
              })}
            </svg>

            {/* Center Label */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              {activeSlice ? (
                <>
                  <span className="max-w-full truncate text-[11px] font-medium text-zinc-400">
                    {activeSlice.category}
                  </span>
                  <span className="mt-0.5 font-mono text-sm font-bold text-zinc-100">
                    {formatCurrency(activeSlice.amount, currency)}
                  </span>
                  <span
                    className="mt-0.5 font-mono text-[11px] font-semibold"
                    style={{ color: activeSlice.color }}
                  >
                    {activeSlice.percent.toFixed(1)}%
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[11px] font-medium text-zinc-400">Planned Total</span>
                  <span className="mt-0.5 font-mono text-sm font-bold text-zinc-100">
                    {formatCurrency(totalAmount, currency)}
                  </span>
                  <span className="mt-0.5 text-[10px] text-zinc-500">Hover slice</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Animated Category Bar Breakdown */}
        <div className="space-y-2.5 md:col-span-7 lg:col-span-8">
          {slices.map((slice, idx) => {
            const isHovered = hoveredCategory === slice.category;
            return (
              <div
                key={slice.category}
                onMouseEnter={() => setHoveredCategory(slice.category)}
                onMouseLeave={() => setHoveredCategory(null)}
                className={`rounded-lg border px-3 py-2 transition-colors ${
                  isHovered
                    ? 'border-zinc-700 bg-zinc-900/90'
                    : 'border-zinc-800/70 bg-zinc-900/45'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate font-medium text-zinc-200">{slice.category}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono">
                    <span className="text-zinc-400">{slice.percent.toFixed(1)}%</span>
                    <span className="font-semibold text-zinc-100">
                      {formatCurrency(slice.amount, currency)}
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/90">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: slice.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, slice.percent)}%` }}
                    transition={{
                      duration: 0.65,
                      delay: idx * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
