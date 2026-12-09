import { AlertTriangle, Calculator, CalendarClock, PackageCheck, Sparkles } from 'lucide-react';
import type { IssueBadgeKind } from '../types';
import { parseIssueBadge } from '../utils/formatters';

interface IssueBadgeRowProps {
  issue: string;
  compact?: boolean;
}

const BADGE_STYLES: Record<
  IssueBadgeKind,
  {
    pill: string;
    icon: typeof Calculator;
    categoryLabel: string;
  }
> = {
  'Math Check': {
    pill: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    icon: Calculator,
    categoryLabel: 'Deterministic',
  },
  'Schedule Check': {
    pill: 'bg-violet-500/15 text-violet-300 border-violet-500/35',
    icon: CalendarClock,
    categoryLabel: 'Deterministic',
  },
  'Logistics Check': {
    pill: 'bg-blue-500/15 text-blue-300 border-blue-500/35',
    icon: PackageCheck,
    categoryLabel: 'Deterministic',
  },
  'AI Critique': {
    pill: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    icon: Sparkles,
    categoryLabel: 'AI Audit',
  },
  Other: {
    pill: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    icon: AlertTriangle,
    categoryLabel: 'Audit',
  },
};

export function IssueBadgeRow({ issue, compact = false }: IssueBadgeRowProps) {
  const parsed = parseIssueBadge(issue);
  const style = BADGE_STYLES[parsed.kind];
  const Icon = style.icon;

  return (
    <div
      className={`flex flex-col gap-1.5 rounded-lg border border-zinc-800/80 bg-zinc-950/60 ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      } sm:flex-row sm:items-start sm:gap-2.5`}
    >
      <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-tight ${style.pill}`}
        >
          <Icon className="h-3 w-3" />
          {parsed.kind}
        </span>
      </div>
      <p className="text-xs leading-relaxed text-zinc-300 sm:text-[13px]">{parsed.message}</p>
    </div>
  );
}
