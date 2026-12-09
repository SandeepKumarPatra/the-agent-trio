import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  GitCompareArrows,
  ListChecks,
  MinusCircle,
  PencilLine,
  PlusCircle,
  Wallet,
} from 'lucide-react';
import type { BudgetItem, ChecklistItem, CurrencyCode, EventPlan, ScheduleItem } from '../types';
import { formatCurrency } from '../utils/formatters';

interface DraftComparisonProps {
  draftPlan: EventPlan;
  finalPlan: EventPlan;
  budgetCap: number;
  currency: CurrencyCode;
  scoreProgression?: number[];
}

interface BudgetDiffEntry {
  kind: 'added' | 'removed' | 'modified';
  category: string;
  item: string;
  draftCost?: number;
  finalCost?: number;
  delta: number;
}

interface ScheduleDiffEntry {
  kind: 'added' | 'removed' | 'modified';
  title: string;
  draftSlot?: ScheduleItem;
  finalSlot?: ScheduleItem;
}

interface ChecklistDiffEntry {
  kind: 'added' | 'removed' | 'modified';
  task: string;
  draftItem?: ChecklistItem;
  finalItem?: ChecklistItem;
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function diffBudgetItems(draftItems: BudgetItem[], finalItems: BudgetItem[]): BudgetDiffEntry[] {
  const diffs: BudgetDiffEntry[] = [];
  const usedFinalIndexes = new Set<number>();

  for (const dItem of draftItems) {
    const dItemNorm = normalizeKey(dItem.item);
    const dCatNorm = normalizeKey(dItem.category);

    // Match by exact category + item first, then by item name alone
    let matchIdx = finalItems.findIndex(
      (f, idx) =>
        !usedFinalIndexes.has(idx) &&
        normalizeKey(f.item) === dItemNorm &&
        normalizeKey(f.category) === dCatNorm,
    );
    if (matchIdx === -1) {
      matchIdx = finalItems.findIndex(
        (f, idx) => !usedFinalIndexes.has(idx) && normalizeKey(f.item) === dItemNorm,
      );
    }

    if (matchIdx !== -1) {
      usedFinalIndexes.add(matchIdx);
      const fItem = finalItems[matchIdx];
      const delta = fItem.cost - dItem.cost;
      if (Math.abs(delta) > 0.01 || normalizeKey(fItem.category) !== dCatNorm) {
        diffs.push({
          kind: 'modified',
          category: fItem.category,
          item: fItem.item,
          draftCost: dItem.cost,
          finalCost: fItem.cost,
          delta,
        });
      }
    } else {
      diffs.push({
        kind: 'removed',
        category: dItem.category,
        item: dItem.item,
        draftCost: dItem.cost,
        delta: -dItem.cost,
      });
    }
  }

  finalItems.forEach((fItem, idx) => {
    if (!usedFinalIndexes.has(idx)) {
      diffs.push({
        kind: 'added',
        category: fItem.category,
        item: fItem.item,
        finalCost: fItem.cost,
        delta: fItem.cost,
      });
    }
  });

  return diffs;
}

function diffScheduleItems(
  draftSlots: ScheduleItem[],
  finalSlots: ScheduleItem[],
): ScheduleDiffEntry[] {
  const diffs: ScheduleDiffEntry[] = [];
  const usedFinal = new Set<number>();

  for (const dSlot of draftSlots) {
    const dTitle = normalizeKey(dSlot.title);
    let matchIdx = finalSlots.findIndex(
      (f, idx) => !usedFinal.has(idx) && normalizeKey(f.title) === dTitle,
    );
    if (matchIdx === -1) {
      matchIdx = finalSlots.findIndex(
        (f, idx) =>
          !usedFinal.has(idx) &&
          f.start_time === dSlot.start_time &&
          f.end_time === dSlot.end_time,
      );
    }

    if (matchIdx !== -1) {
      usedFinal.add(matchIdx);
      const fSlot = finalSlots[matchIdx];
      if (
        fSlot.start_time !== dSlot.start_time ||
        fSlot.end_time !== dSlot.end_time ||
        normalizeKey(fSlot.title) !== dTitle ||
        normalizeKey(fSlot.notes) !== normalizeKey(dSlot.notes)
      ) {
        diffs.push({
          kind: 'modified',
          title: fSlot.title,
          draftSlot: dSlot,
          finalSlot: fSlot,
        });
      }
    } else {
      diffs.push({
        kind: 'removed',
        title: dSlot.title,
        draftSlot: dSlot,
      });
    }
  }

  finalSlots.forEach((fSlot, idx) => {
    if (!usedFinal.has(idx)) {
      diffs.push({
        kind: 'added',
        title: fSlot.title,
        finalSlot: fSlot,
      });
    }
  });

  return diffs;
}

function diffChecklistItems(
  draftList: ChecklistItem[],
  finalList: ChecklistItem[],
): ChecklistDiffEntry[] {
  const diffs: ChecklistDiffEntry[] = [];
  const usedFinal = new Set<number>();

  for (const dItem of draftList) {
    const dTask = normalizeKey(dItem.task);
    const matchIdx = finalList.findIndex(
      (f, idx) => !usedFinal.has(idx) && normalizeKey(f.task) === dTask,
    );

    if (matchIdx !== -1) {
      usedFinal.add(matchIdx);
      const fItem = finalList[matchIdx];
      if (normalizeKey(fItem.owner) !== normalizeKey(dItem.owner)) {
        diffs.push({
          kind: 'modified',
          task: fItem.task,
          draftItem: dItem,
          finalItem: fItem,
        });
      }
    } else {
      diffs.push({
        kind: 'removed',
        task: dItem.task,
        draftItem: dItem,
      });
    }
  }

  finalList.forEach((fItem, idx) => {
    if (!usedFinal.has(idx)) {
      diffs.push({
        kind: 'added',
        task: fItem.task,
        finalItem: fItem,
      });
    }
  });

  return diffs;
}

export function DraftComparison({
  draftPlan,
  finalPlan,
  budgetCap,
  currency,
  scoreProgression = [],
}: DraftComparisonProps) {
  const budgetDiffs = useMemo(
    () => diffBudgetItems(draftPlan.budget_items, finalPlan.budget_items),
    [draftPlan.budget_items, finalPlan.budget_items],
  );
  const scheduleDiffs = useMemo(
    () => diffScheduleItems(draftPlan.schedule, finalPlan.schedule),
    [draftPlan.schedule, finalPlan.schedule],
  );
  const checklistDiffs = useMemo(
    () => diffChecklistItems(draftPlan.checklist, finalPlan.checklist),
    [draftPlan.checklist, finalPlan.checklist],
  );

  const totalDelta = finalPlan.total_budget - draftPlan.total_budget;
  const draftOverCap = draftPlan.total_budget > budgetCap;
  const finalOverCap = finalPlan.total_budget > budgetCap;
  const hasAnyDiff =
    Math.abs(totalDelta) > 0.01 ||
    budgetDiffs.length > 0 ||
    scheduleDiffs.length > 0 ||
    checklistDiffs.length > 0;

  const firstScore = scoreProgression.length >= 2 ? scoreProgression[0] : null;
  const lastScore =
    scoreProgression.length >= 2 ? scoreProgression[scoreProgression.length - 1] : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Summary Header Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
            <Wallet className="h-3.5 w-3.5 text-indigo-400" />
            Total Budget Delta
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-2 font-mono">
            <span className={draftOverCap ? 'text-sm text-rose-300 line-through' : 'text-sm text-zinc-400'}>
              {formatCurrency(draftPlan.total_budget, currency)}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
            <span className={`text-base font-bold ${finalOverCap ? 'text-amber-300' : 'text-emerald-300'}`}>
              {formatCurrency(finalPlan.total_budget, currency)}
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-zinc-400">
            Net change:{' '}
            <span className={totalDelta <= 0 ? 'text-emerald-300' : 'text-amber-300'}>
              {totalDelta >= 0 ? '+' : '-'}
              {formatCurrency(Math.abs(totalDelta), currency)}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
            <GitCompareArrows className="h-3.5 w-3.5 text-amber-400" />
            Audit Revisions Applied
          </div>
          <div className="mt-2 font-mono text-base font-bold text-zinc-100">
            {budgetDiffs.length + scheduleDiffs.length + checklistDiffs.length} change
            {budgetDiffs.length + scheduleDiffs.length + checklistDiffs.length === 1 ? '' : 's'}
          </div>
          <p className="mt-1 text-[11px] text-zinc-400">
            {budgetDiffs.length} budget · {scheduleDiffs.length} schedule · {checklistDiffs.length}{' '}
            checklist
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            {firstScore !== null && lastScore !== null ? 'Readiness Progression' : 'Cap Compliance'}
          </div>
          {firstScore !== null && lastScore !== null ? (
            <>
              <div className="mt-2 flex items-center gap-2 font-mono">
                <span className="text-sm text-amber-300">{firstScore}/100</span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
                <span className="text-base font-bold text-emerald-300">{lastScore}/100</span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-emerald-300/90">
                +{lastScore - firstScore} points after revision
              </p>
            </>
          ) : (
            <>
              <div className="mt-2 text-sm font-semibold text-zinc-100">
                {draftOverCap && !finalOverCap
                  ? 'Brought within budget cap'
                  : finalOverCap
                    ? 'Requires cap review'
                    : 'Within budget cap'}
              </div>
              <p className="mt-1 font-mono text-[11px] text-zinc-400">
                Cap: {formatCurrency(budgetCap, currency)}
              </p>
            </>
          )}
        </div>
      </div>

      {!hasAnyDiff && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          Draft 1 already passed Devil&apos;s Advocate&apos;s audit on the first pass, so no
          revisions were needed between Draft 1 and Final.
        </div>
      )}

      {/* Budget Line Items Diff */}
      {budgetDiffs.length > 0 && (
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/55 p-4">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <Wallet className="h-3.5 w-3.5 text-indigo-400" />
            Budget Line Item Changes ({budgetDiffs.length})
          </h4>
          <div className="space-y-2">
            {budgetDiffs.map((diff, idx) => (
              <div
                key={`${diff.kind}-${diff.item}-${idx}`}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                  diff.kind === 'added'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : diff.kind === 'removed'
                      ? 'border-rose-500/30 bg-rose-500/10'
                      : 'border-amber-500/30 bg-amber-500/10'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {diff.kind === 'added' && (
                    <PlusCircle className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  )}
                  {diff.kind === 'removed' && (
                    <MinusCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  )}
                  {diff.kind === 'modified' && (
                    <PencilLine className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  )}
                  <span className="rounded border border-zinc-700/80 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300">
                    {diff.category}
                  </span>
                  <span
                    className={`truncate font-medium ${
                      diff.kind === 'removed' ? 'text-zinc-400 line-through' : 'text-zinc-100'
                    }`}
                  >
                    {diff.item}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2 font-mono">
                  {diff.kind === 'modified' && diff.draftCost !== undefined && diff.finalCost !== undefined && (
                    <span className="text-zinc-400">
                      {formatCurrency(diff.draftCost, currency)} →{' '}
                      <span className="text-zinc-100">
                        {formatCurrency(diff.finalCost, currency)}
                      </span>
                    </span>
                  )}
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      diff.delta < 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : diff.kind === 'added'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {diff.delta >= 0 ? '+' : '-'}
                    {formatCurrency(Math.abs(diff.delta), currency)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Schedule Changes */}
      {scheduleDiffs.length > 0 && (
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/55 p-4">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <CalendarClock className="h-3.5 w-3.5 text-cyan-400" />
            Schedule Timeline Changes ({scheduleDiffs.length})
          </h4>
          <div className="space-y-2">
            {scheduleDiffs.map((diff, idx) => (
              <div
                key={`${diff.kind}-${diff.title}-${idx}`}
                className={`rounded-lg border px-3 py-2.5 text-xs ${
                  diff.kind === 'added'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : diff.kind === 'removed'
                      ? 'border-rose-500/30 bg-rose-500/10'
                      : 'border-amber-500/30 bg-amber-500/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-zinc-100">
                    {diff.kind === 'added' && <PlusCircle className="h-3.5 w-3.5 text-emerald-400" />}
                    {diff.kind === 'removed' && <MinusCircle className="h-3.5 w-3.5 text-rose-400" />}
                    {diff.kind === 'modified' && <PencilLine className="h-3.5 w-3.5 text-amber-400" />}
                    <span className={diff.kind === 'removed' ? 'line-through text-zinc-400' : ''}>
                      {diff.title}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-300">
                    {diff.kind === 'modified' && diff.draftSlot && diff.finalSlot
                      ? `${diff.draftSlot.start_time}-${diff.draftSlot.end_time} → ${diff.finalSlot.start_time}-${diff.finalSlot.end_time}`
                      : diff.finalSlot
                        ? `${diff.finalSlot.start_time} - ${diff.finalSlot.end_time}`
                        : diff.draftSlot
                          ? `${diff.draftSlot.start_time} - ${diff.draftSlot.end_time}`
                          : ''}
                  </span>
                </div>
                {diff.finalSlot?.notes && (
                  <p className="mt-1 text-[11px] text-zinc-300/90">{diff.finalSlot.notes}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Checklist Additions / Changes */}
      {checklistDiffs.length > 0 && (
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/55 p-4">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <ListChecks className="h-3.5 w-3.5 text-violet-400" />
            Checklist Additions &amp; Updates ({checklistDiffs.length})
          </h4>
          <div className="space-y-2">
            {checklistDiffs.map((diff, idx) => (
              <div
                key={`${diff.kind}-${diff.task}-${idx}`}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                  diff.kind === 'added'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : diff.kind === 'removed'
                      ? 'border-rose-500/30 bg-rose-500/10'
                      : 'border-amber-500/30 bg-amber-500/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  {diff.kind === 'added' && <PlusCircle className="h-3.5 w-3.5 text-emerald-400" />}
                  {diff.kind === 'removed' && <MinusCircle className="h-3.5 w-3.5 text-rose-400" />}
                  {diff.kind === 'modified' && <PencilLine className="h-3.5 w-3.5 text-amber-400" />}
                  <span className={diff.kind === 'removed' ? 'text-zinc-400 line-through' : 'text-zinc-200'}>
                    {diff.task}
                  </span>
                </div>
                <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300">
                  {diff.finalItem?.owner ?? diff.draftItem?.owner}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
