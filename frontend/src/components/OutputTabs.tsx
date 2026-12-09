import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Copy,
  FileSpreadsheet,
  GitCompareArrows,
  ListChecks,
  PieChart,
  Square,
  Users,
  Wallet,
} from 'lucide-react';
import type { ChecklistItem, EventPlan, EventRequest, FinalPlanEvent } from '../types';
import {
  computeSlotDuration,
  formatBudgetAsCSV,
  formatCurrency,
  formatPlanAsICS,
  formatPlanAsMarkdown,
  triggerFileDownload,
} from '../utils/formatters';
import { BudgetDonutChart } from './BudgetDonutChart';
import { DraftComparison } from './DraftComparison';
import { IssueBadgeRow } from './IssueBadge';
import { ReadinessGauge } from './ReadinessGauge';

type OutputTabKey = 'schedule' | 'budget' | 'checklist';

interface OutputTabsProps {
  finalResult: FinalPlanEvent;
  initialDraftPlan: EventPlan | null;
  scoreProgression: number[];
  request: EventRequest;
  checklist: ChecklistItem[];
  onToggleChecklistItem: (index: number) => void;
}

function makeFileSlug(eventType: string): string {
  return (
    eventType
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'event-plan'
  );
}

export function OutputTabs({
  finalResult,
  initialDraftPlan,
  scoreProgression,
  request,
  checklist,
  onToggleChecklistItem,
}: OutputTabsProps) {
  const [activeTab, setActiveTab] = useState<OutputTabKey>('schedule');
  const [compareMode, setCompareMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportedType, setExportedType] = useState<'ics' | 'csv' | null>(null);

  const currency = request.currency ?? 'INR';
  const plan: EventPlan = finalResult.plan;
  const draft1Plan = finalResult.initial_plan ?? initialDraftPlan;
  const effectiveProgression =
    finalResult.score_progression && finalResult.score_progression.length > 0
      ? finalResult.score_progression
      : scoreProgression;
  const finalReadinessScore =
    typeof finalResult.readiness_score === 'number'
      ? finalResult.readiness_score
      : effectiveProgression.length > 0
        ? effectiveProgression[effectiveProgression.length - 1]
        : null;

  const advisoryIssues = !finalResult.approved ? finalResult.critique.issues : [];

  const sortedSchedule = useMemo(() => {
    return [...plan.schedule].sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [plan.schedule]);

  const itemizedSum = useMemo(() => {
    return plan.budget_items.reduce((sum, item) => sum + item.cost, 0);
  }, [plan.budget_items]);

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of plan.budget_items) {
      map.set(item.category, (map.get(item.category) ?? 0) + item.cost);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [plan.budget_items]);

  const budgetCap = Math.max(request.budget, 1);
  const usedPercentRaw = (plan.total_budget / budgetCap) * 100;
  const usedPercentClamped = Math.min(Math.max(usedPercentRaw, 0), 100);
  const budgetDelta = request.budget - plan.total_budget;
  const isOverBudget = budgetDelta < -0.01;

  const completedTasks = checklist.filter((t) => t.done).length;
  const checklistPercent =
    checklist.length > 0 ? Math.round((completedTasks / checklist.length) * 100) : 0;

  const handleCopyMarkdown = async () => {
    const markdown = formatPlanAsMarkdown(
      request,
      {
        ...plan,
        checklist,
      },
      advisoryIssues,
    );
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = markdown;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleExportICS = () => {
    const ics = formatPlanAsICS(request, plan);
    triggerFileDownload(`${makeFileSlug(request.event_type)}-schedule.ics`, ics, 'text/calendar;charset=utf-8');
    setExportedType('ics');
    window.setTimeout(() => setExportedType(null), 2000);
  };

  const handleExportCSV = () => {
    const csv = formatBudgetAsCSV(request, plan);
    triggerFileDownload(`${makeFileSlug(request.event_type)}-budget.csv`, csv, 'text/csv;charset=utf-8');
    setExportedType('csv');
    window.setTimeout(() => setExportedType(null), 2000);
  };

  const tabItems: Array<{ key: OutputTabKey; label: string; icon: typeof CalendarClock }> = [
    { key: 'schedule', label: 'Schedule Timeline', icon: CalendarClock },
    { key: 'budget', label: 'Budget Split', icon: PieChart },
    { key: 'checklist', label: 'Interactive Checklist', icon: ListChecks },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="space-y-4"
    >
      {/* Amber Advisory Notes (shown cleanly whenever final_plan.approved === false) */}
      {!finalResult.approved && advisoryIssues.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 shadow-lg shadow-black/20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-amber-200">Advisory Notes</h3>
                <p className="text-xs text-amber-200/80">
                  Max revisions ({finalResult.revisions_used}) reached. Review these remaining
                  recommendations before finalizing vendor commitments.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-200">
              {advisoryIssues.length} note{advisoryIssues.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="space-y-2">
            {advisoryIssues.map((issue, idx) => (
              <IssueBadgeRow key={`advisory-${idx}`} issue={issue} />
            ))}
          </div>
        </div>
      )}

      {/* Main Output Card */}
      <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/65 shadow-xl shadow-black/30 backdrop-blur-md">
        {/* Header + Readiness Gauge + Action Buttons */}
        <div className="flex flex-col gap-4 border-b border-zinc-800/80 p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-semibold tracking-tight text-zinc-100">
                  Final Event Plan
                </h2>
                {finalResult.approved ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Verified &amp; Approved
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                    <AlertTriangle className="h-3 w-3" />
                    Finalized with Advisory Notes
                  </span>
                )}
                <span className="rounded-full border border-zinc-700/80 bg-zinc-950/70 px-2.5 py-0.5 font-mono text-[11px] text-zinc-400">
                  {finalResult.iterations} pass{finalResult.iterations === 1 ? '' : 'es'} ·{' '}
                  {finalResult.revisions_used} revision{finalResult.revisions_used === 1 ? '' : 's'}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                {request.event_type} · {request.date} · {request.guests} guests ·{' '}
                {formatCurrency(request.budget, currency)} cap
              </p>
            </div>

            {finalReadinessScore !== null && (
              <ReadinessGauge score={finalReadinessScore} progression={effectiveProgression} />
            )}
          </div>

          {/* Navigation Tabs + Compare Toggle + Exports */}
          <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="tablist"
                aria-label="Final output views"
                className="inline-flex flex-wrap rounded-xl border border-zinc-800 bg-zinc-950/80 p-1"
              >
                {tabItems.map((tab) => {
                  const Icon = tab.icon;
                  const selected = !compareMode && activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setCompareMode(false);
                        setActiveTab(tab.key);
                      }}
                      className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        selected ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="output-tab-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-indigo-500 shadow-sm"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {draft1Plan && (
                <button
                  type="button"
                  onClick={() => setCompareMode((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    compareMode
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-200 shadow-sm shadow-amber-500/10'
                      : 'border-zinc-700/90 bg-zinc-950/80 text-zinc-200 hover:border-amber-500/40 hover:bg-zinc-800'
                  }`}
                >
                  <GitCompareArrows className="h-3.5 w-3.5 text-amber-400" />
                  Compare Draft 1 vs. Final
                </button>
              )}
            </div>

            {/* Client-Side Export Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportICS}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  exportedType === 'ics'
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-950/80 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
                }`}
              >
                {exportedType === 'ics' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <CalendarPlus className="h-3.5 w-3.5 text-cyan-400" />
                )}
                {exportedType === 'ics' ? 'Downloaded .ics' : 'Export Calendar (.ics)'}
              </button>

              <button
                type="button"
                onClick={handleExportCSV}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  exportedType === 'csv'
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-950/80 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
                }`}
              >
                {exportedType === 'csv' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
                )}
                {exportedType === 'csv' ? 'Downloaded .csv' : 'Export Budget (.csv)'}
              </button>

              <button
                type="button"
                onClick={handleCopyMarkdown}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                  copied
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-950/80 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
                }`}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy Markdown'}
              </button>
            </div>
          </div>
        </div>

        {/* Tab / Comparison Body */}
        <div className="p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={compareMode && draft1Plan ? 'compare' : activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {compareMode && draft1Plan ? (
                <DraftComparison
                  draftPlan={draft1Plan}
                  finalPlan={plan}
                  budgetCap={request.budget}
                  currency={currency}
                  scoreProgression={effectiveProgression}
                />
              ) : activeTab === 'schedule' ? (
                <div className="relative space-y-3 pl-4 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-zinc-800">
                  {sortedSchedule.map((slot, idx) => {
                    const duration = computeSlotDuration(slot.start_time, slot.end_time);
                    return (
                      <motion.div
                        key={`${slot.start_time}-${slot.title}-${idx}`}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.04, type: 'spring', stiffness: 360, damping: 28 }}
                      >
                        <div className="hover-lift relative rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 hover:border-indigo-500/40">
                          <span className="absolute top-5 -left-[17px] h-2.5 w-2.5 rounded-full border-2 border-zinc-900 bg-indigo-400" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-indigo-300">
                                <Clock className="h-3 w-3" />
                                {slot.start_time} - {slot.end_time}
                              </span>
                              {duration && (
                                <span className="rounded-md bg-zinc-800/80 px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                                  {duration}
                                </span>
                              )}
                            </div>
                          </div>
                          <h3 className="mt-2 text-sm font-semibold text-zinc-100">{slot.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-zinc-400">{slot.notes}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              ) : activeTab === 'budget' ? (
                <div className="space-y-5">
                  {/* Budget Summary KPI Cards */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="hover-lift rounded-xl border border-zinc-800/80 bg-zinc-950/65 p-4 hover:border-indigo-500/40">
                      <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
                        <Wallet className="h-3.5 w-3.5 text-indigo-400" />
                        Planned Spend
                      </div>
                      <div className="mt-1.5 font-mono text-xl font-bold text-zinc-100">
                        {formatCurrency(plan.total_budget, currency)}
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-zinc-400">
                        {usedPercentRaw.toFixed(1)}% of {formatCurrency(request.budget, currency)} cap
                      </p>
                    </div>

                    <div className="hover-lift rounded-xl border border-zinc-800/80 bg-zinc-950/65 p-4 hover:border-emerald-500/40">
                      <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
                        {isOverBudget ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                        {isOverBudget ? 'Over Budget' : 'Budget Remaining'}
                      </div>
                      <div
                        className={`mt-1.5 font-mono text-xl font-bold ${
                          isOverBudget ? 'text-amber-300' : 'text-emerald-300'
                        }`}
                      >
                        {formatCurrency(Math.abs(budgetDelta), currency)}
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400">
                        {isOverBudget ? 'Exceeds target cap' : 'Under target budget cap'}
                      </p>
                    </div>

                    <div className="hover-lift rounded-xl border border-zinc-800/80 bg-zinc-950/65 p-4 hover:border-cyan-500/40">
                      <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
                        <Users className="h-3.5 w-3.5 text-cyan-400" />
                        Cost Per Guest
                      </div>
                      <div className="mt-1.5 font-mono text-xl font-bold text-zinc-100">
                        {formatCurrency(plan.total_budget / Math.max(request.guests, 1), currency)}
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-zinc-400">
                        {request.guests} guests · {plan.budget_items.length} line items
                      </p>
                    </div>
                  </div>

                  {/* Total vs Limit Progress Bar */}
                  <div className="hover-lift rounded-xl border border-zinc-800/80 bg-zinc-950/65 p-4 hover:border-zinc-700/80">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
                          <Wallet className="h-4 w-4 text-indigo-400" />
                          Total Planned Spend vs. Budget Limit
                        </div>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-mono text-2xl font-bold text-zinc-100">
                            {formatCurrency(plan.total_budget, currency)}
                          </span>
                          <span className="font-mono text-xs text-zinc-400">
                            / {formatCurrency(request.budget, currency)} limit
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-xs font-medium ${
                            isOverBudget
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {usedPercentRaw.toFixed(1)}% used ·{' '}
                          {isOverBudget
                            ? `${formatCurrency(Math.abs(budgetDelta), currency)} over limit`
                            : `${formatCurrency(budgetDelta, currency)} remaining`}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${usedPercentClamped}%` }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                        className={`h-full rounded-full ${
                          isOverBudget
                            ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                            : usedPercentRaw > 90
                              ? 'bg-gradient-to-r from-indigo-500 to-cyan-400'
                              : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Animated SVG Budget Breakdown Donut & Bars */}
                  <BudgetDonutChart
                    categoryTotals={categoryTotals}
                    totalAmount={plan.total_budget}
                    currency={currency}
                  />

                  {/* Itemized Budget Table */}
                  <div className="overflow-x-auto rounded-xl border border-zinc-800/80">
                    <table className="w-full border-separate border-spacing-0 text-left text-xs">
                      <thead className="bg-zinc-950/90 text-[11px] uppercase tracking-wider text-zinc-400">
                        <tr>
                          <th className="border-b border-zinc-800 px-4 py-3 font-semibold">Category</th>
                          <th className="border-b border-zinc-800 px-4 py-3 font-semibold">Item</th>
                          <th className="border-b border-zinc-800 px-4 py-3 text-right font-semibold">
                            Cost
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-zinc-950/40">
                        {plan.budget_items.map((row, idx) => (
                          <tr
                            key={`${row.category}-${row.item}-${idx}`}
                            className="hover-lift transition-colors hover:bg-zinc-900/65"
                          >
                            <td className="border-b border-zinc-800/70 px-4 py-3 whitespace-nowrap">
                              <span className="rounded-md border border-zinc-700/80 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                                {row.category}
                              </span>
                            </td>
                            <td className="border-b border-zinc-800/70 px-4 py-3 text-zinc-200">
                              {row.item}
                            </td>
                            <td className="border-b border-zinc-800/70 px-4 py-3 text-right font-mono font-medium text-zinc-100">
                              {formatCurrency(row.cost, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-zinc-950/90 font-semibold">
                        <tr>
                          <td className="border-t border-zinc-700/80 px-4 py-3 text-zinc-300" colSpan={2}>
                            Total ({plan.budget_items.length} line items)
                            {Math.abs(itemizedSum - plan.total_budget) > 0.01 && (
                              <span className="ml-2 text-[11px] font-normal text-amber-300">
                                (Itemized sum: {formatCurrency(itemizedSum, currency)})
                              </span>
                            )}
                          </td>
                          <td className="border-t border-zinc-700/80 px-4 py-3 text-right font-mono text-sm text-emerald-300">
                            {formatCurrency(plan.total_budget, currency)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="hover-lift rounded-xl border border-zinc-800/80 bg-zinc-950/65 p-4 hover:border-zinc-700/80">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-zinc-300">
                        Preparation Progress ({completedTasks} of {checklist.length} tasks completed)
                      </span>
                      <span className="font-mono font-semibold text-indigo-300">
                        {checklistPercent}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                      <motion.div
                        className="h-full rounded-full bg-indigo-500"
                        initial={false}
                        animate={{ width: `${checklistPercent}%` }}
                        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    {checklist.map((item, idx) => (
                      <motion.div
                        key={`${item.task}-${idx}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03, type: 'spring', stiffness: 380, damping: 28 }}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleChecklistItem(idx)}
                          className={`hover-lift flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left active:scale-[0.99] ${
                            item.done
                              ? 'border-emerald-500/30 bg-emerald-950/15 hover:border-emerald-500/50'
                              : 'border-zinc-800/80 bg-zinc-950/55 hover:border-zinc-700 hover:bg-zinc-900/70'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <motion.span
                              key={item.done ? 'checked' : 'unchecked'}
                              initial={{ scale: 0.75 }}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                              className="mt-0.5 shrink-0 text-indigo-400"
                            >
                              {item.done ? (
                                <CheckSquare className="h-4 w-4 text-emerald-400" />
                              ) : (
                                <Square className="h-4 w-4 text-zinc-500" />
                              )}
                            </motion.span>
                            <span
                              className={`text-xs leading-relaxed sm:text-[13px] ${
                                item.done ? 'text-zinc-400 line-through' : 'text-zinc-200'
                              }`}
                            >
                              {item.task}
                            </span>
                          </div>
                          <span className="shrink-0 rounded-full border border-zinc-700/80 bg-zinc-900 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                            {item.owner}
                          </span>
                        </button>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </motion.section>
  );
}
