import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Copy,
  ListChecks,
  PieChart,
  Square,
  Wallet,
} from 'lucide-react';
import type { ChecklistItem, EventPlan, EventRequest, FinalPlanEvent } from '../types';
import { computeSlotDuration, formatCurrency, formatPlanAsMarkdown } from '../utils/formatters';
import { IssueBadgeRow } from './IssueBadge';

type OutputTabKey = 'schedule' | 'budget' | 'checklist';

interface OutputTabsProps {
  finalResult: FinalPlanEvent;
  request: EventRequest;
  checklist: ChecklistItem[];
  onToggleChecklistItem: (index: number) => void;
}

export function OutputTabs({
  finalResult,
  request,
  checklist,
  onToggleChecklistItem,
}: OutputTabsProps) {
  const [activeTab, setActiveTab] = useState<OutputTabKey>('schedule');
  const [copied, setCopied] = useState(false);

  const plan: EventPlan = finalResult.plan;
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
      // Fallback for restricted clipboard contexts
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

  return (
    <section className="space-y-4">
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
        {/* Header + Tabs + Copy Markdown */}
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-800/80 p-5 lg:flex-row lg:items-center">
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
              {request.event_type} · {request.date} · {request.guests} guests
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3 Tab Buttons */}
            <div
              role="tablist"
              aria-label="Final output views"
              className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950/80 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'schedule'}
                onClick={() => setActiveTab('schedule')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === 'schedule'
                    ? 'bg-indigo-500 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Schedule Timeline
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'budget'}
                onClick={() => setActiveTab('budget')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === 'budget'
                    ? 'bg-indigo-500 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <PieChart className="h-3.5 w-3.5" />
                Budget Split
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'checklist'}
                onClick={() => setActiveTab('checklist')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === 'checklist'
                    ? 'bg-indigo-500 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" />
                Interactive Checklist
              </button>
            </div>

            {/* Copy Markdown Button */}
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

        {/* Tab Body */}
        <div className="p-5">
          {/* TAB 1: Schedule Timeline */}
          {activeTab === 'schedule' && (
            <div className="relative space-y-3 pl-4 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-zinc-800">
              {sortedSchedule.map((slot, idx) => {
                const duration = computeSlotDuration(slot.start_time, slot.end_time);
                return (
                  <div
                    key={`${slot.start_time}-${slot.title}-${idx}`}
                    className="relative rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 transition hover:border-zinc-700/80"
                  >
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
                );
              })}
            </div>
          )}

          {/* TAB 2: Budget Split */}
          {activeTab === 'budget' && (
            <div className="space-y-5">
              {/* Total vs Limit Progress Bar */}
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/65 p-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
                      <Wallet className="h-4 w-4 text-indigo-400" />
                      Total Planned Spend vs. Budget Limit
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-2xl font-bold text-zinc-100">
                        {formatCurrency(plan.total_budget)}
                      </span>
                      <span className="font-mono text-xs text-zinc-400">
                        / {formatCurrency(request.budget)} limit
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
                        ? `${formatCurrency(Math.abs(budgetDelta))} over limit`
                        : `${formatCurrency(budgetDelta)} remaining`}
                    </span>
                  </div>
                </div>

                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isOverBudget
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                        : usedPercentRaw > 90
                          ? 'bg-gradient-to-r from-indigo-500 to-cyan-400'
                          : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                    }`}
                    style={{ width: `${usedPercentClamped}%` }}
                  />
                </div>

                {/* Category Breakdown Pills */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {categoryTotals.map(([category, amount]) => (
                    <div
                      key={category}
                      className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-xs"
                    >
                      <span className="text-zinc-400">{category}</span>
                      <span className="font-mono font-semibold text-zinc-200">
                        {formatCurrency(amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Itemized Budget Table */}
              <div className="overflow-x-auto rounded-xl border border-zinc-800/80">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-zinc-950/90 text-[11px] uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="border-b border-zinc-800 px-4 py-3 font-semibold">Category</th>
                      <th className="border-b border-zinc-800 px-4 py-3 font-semibold">Item</th>
                      <th className="border-b border-zinc-800 px-4 py-3 text-right font-semibold">
                        Cost
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70 bg-zinc-950/40">
                    {plan.budget_items.map((row, idx) => (
                      <tr key={`${row.category}-${row.item}-${idx}`} className="hover:bg-zinc-900/50">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="rounded-md border border-zinc-700/80 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                            {row.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-zinc-200">{row.item}</td>
                        <td className="px-4 py-3 text-right font-mono font-medium text-zinc-100">
                          {formatCurrency(row.cost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-zinc-700/80 bg-zinc-950/90 font-semibold">
                    <tr>
                      <td className="px-4 py-3 text-zinc-300" colSpan={2}>
                        Total ({plan.budget_items.length} line items)
                        {Math.abs(itemizedSum - plan.total_budget) > 0.01 && (
                          <span className="ml-2 text-[11px] font-normal text-amber-300">
                            (Itemized sum: {formatCurrency(itemizedSum)})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-emerald-300">
                        {formatCurrency(plan.total_budget)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Interactive Checklist */}
          {activeTab === 'checklist' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/65 p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-zinc-300">
                    Preparation Progress ({completedTasks} of {checklist.length} tasks completed)
                  </span>
                  <span className="font-mono font-semibold text-indigo-300">
                    {checklistPercent}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                    style={{ width: `${checklistPercent}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                {checklist.map((item, idx) => (
                  <button
                    key={`${item.task}-${idx}`}
                    type="button"
                    onClick={() => onToggleChecklistItem(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition ${
                      item.done
                        ? 'border-emerald-500/30 bg-emerald-950/15'
                        : 'border-zinc-800/80 bg-zinc-950/55 hover:border-zinc-700 hover:bg-zinc-900/70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 shrink-0 text-indigo-400">
                        {item.done ? (
                          <CheckSquare className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Square className="h-4 w-4 text-zinc-500" />
                        )}
                      </span>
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
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
