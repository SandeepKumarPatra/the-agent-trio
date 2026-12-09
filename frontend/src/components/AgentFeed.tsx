import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Hammer,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { AgentName, FeedEntry } from '../types';
import { formatCurrency, parseIssueBadge } from '../utils/formatters';
import { IssueBadgeRow } from './IssueBadge';

interface AgentFeedProps {
  entries: FeedEntry[];
  activeAgent: AgentName | null;
  activeIteration: number;
  budgetCap: number;
  isStreaming: boolean;
  errorMessage: string | null;
}

const AGENT_PIPELINE: Array<{
  name: AgentName;
  role: string;
  accent: string;
  activeRing: string;
  icon: typeof BrainCircuit;
}> = [
  {
    name: 'Mastermind',
    role: 'Constraints & Strategy',
    accent: 'text-sky-300',
    activeRing: 'border-sky-500/60 bg-sky-500/10',
    icon: BrainCircuit,
  },
  {
    name: 'Workhorse',
    role: 'Schedule, Budget & Tasks',
    accent: 'text-emerald-300',
    activeRing: 'border-emerald-500/60 bg-emerald-500/10',
    icon: Hammer,
  },
  {
    name: "Devil's Advocate",
    role: 'Deterministic + AI Audit',
    accent: 'text-amber-300',
    activeRing: 'border-amber-500/60 bg-amber-500/10',
    icon: ShieldAlert,
  },
];

export function AgentFeed({
  entries,
  activeAgent,
  activeIteration,
  budgetCap,
  isStreaming,
  errorMessage,
}: AgentFeedProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isStreaming && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [entries.length, isStreaming]);

  return (
    <section className="flex flex-col rounded-2xl border border-zinc-800/90 bg-zinc-900/65 shadow-xl shadow-black/30 backdrop-blur-md">
      {/* Feed Header & Live Pipeline Bar */}
      <div className="border-b border-zinc-800/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-zinc-100">
              <Bot className="h-4 w-4 text-indigo-400" />
              Agent Collaboration Feed
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Real-time SSE stream: Mastermind → Workhorse → Devil&apos;s Advocate critique loop
            </p>
          </div>
          {isStreaming && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-400" />
              Live Stream
            </span>
          )}
        </div>

        {/* 3-Agent Pipeline Stepper */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {AGENT_PIPELINE.map((stage) => {
            const Icon = stage.icon;
            const isActive = isStreaming && activeAgent === stage.name;
            const hasOutput = entries.some(
              (entry) =>
                (stage.name === 'Mastermind' && entry.kind === 'mastermind_output') ||
                (stage.name === 'Workhorse' && entry.kind === 'workhorse_output') ||
                (stage.name === "Devil's Advocate" && entry.kind === 'critique'),
            );

            return (
              <div
                key={stage.name}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 transition-all ${
                  isActive
                    ? stage.activeRing
                    : hasOutput
                      ? 'border-zinc-700/80 bg-zinc-950/70'
                      : 'border-zinc-800/70 bg-zinc-950/35 opacity-70'
                }`}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900/90">
                  {isActive ? (
                    <Loader2 className={`h-4 w-4 animate-spin ${stage.accent}`} />
                  ) : (
                    <Icon className={`h-4 w-4 ${stage.accent}`} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-zinc-100">
                      {stage.name}
                    </span>
                    {isActive && activeIteration > 0 && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                        Rev {activeIteration}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-zinc-400">{stage.role}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Streamed Entries */}
      <div className="max-h-[580px] space-y-3 overflow-y-auto p-5">
        {entries.length === 0 && !errorMessage && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 px-4 py-12 text-center">
            <Sparkles className="mb-2.5 h-6 w-6 text-zinc-600" />
            <p className="text-sm font-medium text-zinc-300">Ready to orchestrate your event</p>
            <p className="mt-1 max-w-md text-xs text-zinc-500">
              Select a demo preset or submit your own parameters to watch Mastermind, Workhorse,
              and Devil&apos;s Advocate collaborate live.
            </p>
          </div>
        )}

        {entries.map((entry) => {
          if (entry.kind === 'agent_start') {
            const isRevisionWorkhorse = entry.agent === 'Workhorse' && entry.iteration > 0;
            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                  isRevisionWorkhorse
                    ? 'border-amber-500/30 bg-amber-500/5 text-amber-200'
                    : 'border-zinc-800/80 bg-zinc-950/50 text-zinc-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                  <span className="font-semibold text-zinc-100">{entry.agent}</span>
                  {entry.iteration > 0 && (
                    <span className="rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                      Iteration {entry.iteration}/2
                    </span>
                  )}
                  <span className="text-zinc-400">{entry.message}</span>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                  {entry.timestamp}
                </span>
              </div>
            );
          }

          if (entry.kind === 'mastermind_output') {
            return (
              <div
                key={entry.id}
                className="rounded-xl border border-sky-500/30 bg-sky-950/15 p-4"
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="h-4 w-4 text-sky-400" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                      Mastermind Brief
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">{entry.timestamp}</span>
                </div>

                <p className="text-sm leading-relaxed text-zinc-200">{entry.data.summary}</p>

                <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
                    <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      Hard Constraints ({entry.data.constraints.length})
                    </h4>
                    <ul className="space-y-1 text-xs text-zinc-300">
                      {entry.data.constraints.map((c, idx) => (
                        <li key={idx} className="flex gap-1.5">
                          <span className="text-sky-400">•</span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
                    <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      Subtasks ({entry.data.subtasks.length})
                    </h4>
                    <ul className="space-y-1 text-xs text-zinc-300">
                      {entry.data.subtasks.map((s, idx) => (
                        <li key={idx} className="flex gap-1.5">
                          <span className="text-sky-400">•</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
                    <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      Budget Guidance ({entry.data.budget_guidance.length})
                    </h4>
                    <ul className="space-y-1 text-xs text-zinc-300">
                      {entry.data.budget_guidance.map((g, idx) => (
                        <li key={idx} className="flex gap-1.5">
                          <span className="text-sky-400">•</span>
                          <span>{g}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          }

          if (entry.kind === 'workhorse_output') {
            const isRevision = entry.iteration > 0;
            const overBudget = entry.data.total_budget > budgetCap;
            return (
              <div
                key={entry.id}
                className={`rounded-xl border p-4 ${
                  isRevision
                    ? 'border-emerald-500/40 bg-emerald-950/20'
                    : 'border-emerald-500/25 bg-emerald-950/10'
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Hammer className="h-4 w-4 text-emerald-400" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                      Workhorse {isRevision ? `Revised Draft (Iteration ${entry.iteration}/2)` : 'Initial Draft'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">{entry.timestamp}</span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/65 px-3 py-2">
                    <div className="text-[11px] text-zinc-400">Schedule Slots</div>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-100">
                      {entry.data.schedule.length} sessions
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/65 px-3 py-2">
                    <div className="text-[11px] text-zinc-400">Declared Total</div>
                    <div
                      className={`mt-0.5 font-mono text-sm font-semibold ${
                        overBudget ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {formatCurrency(entry.data.total_budget)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/65 px-3 py-2">
                    <div className="text-[11px] text-zinc-400">Checklist Tasks</div>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-100">
                      {entry.data.checklist.length} items
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          if (entry.kind === 'critique') {
            const allIssues = entry.data.issues;
            const deterministicList =
              entry.deterministicIssues.length > 0
                ? entry.deterministicIssues
                : allIssues.filter((issue) => parseIssueBadge(issue).isDeterministic);
            const aiList =
              entry.aiIssues.length > 0
                ? entry.aiIssues
                : allIssues.filter((issue) => !parseIssueBadge(issue).isDeterministic);

            return (
              <div
                key={entry.id}
                className={`rounded-xl border p-4 ${
                  entry.data.approved
                    ? 'border-emerald-500/35 bg-emerald-950/15'
                    : 'border-amber-500/35 bg-amber-950/10'
                }`}
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {entry.data.approved ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-amber-400" />
                    )}
                    <span
                      className={`text-xs font-semibold uppercase tracking-wider ${
                        entry.data.approved ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      Devil&apos;s Advocate Audit (Iteration {entry.iteration})
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        entry.data.approved
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          : 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {entry.data.approved ? 'Approved' : `${allIssues.length} Issue(s) Found`}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">{entry.timestamp}</span>
                </div>

                {entry.data.approved ? (
                  <p className="text-xs text-emerald-200/90">
                    Passed all deterministic validator checks ([Math Check], [Schedule Check],
                    [Logistics Check]) and qualitative AI realism audit.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {deterministicList.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium uppercase tracking-wider text-cyan-300/90">
                          Deterministic Validator Checks ({deterministicList.length})
                        </div>
                        <div className="space-y-1.5">
                          {deterministicList.map((issue, idx) => (
                            <IssueBadgeRow key={`det-${idx}`} issue={issue} compact />
                          ))}
                        </div>
                      </div>
                    )}

                    {aiList.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium uppercase tracking-wider text-rose-300/90">
                          Qualitative AI Audit ({aiList.length})
                        </div>
                        <div className="space-y-1.5">
                          {aiList.map((issue, idx) => (
                            <IssueBadgeRow key={`ai-${idx}`} issue={issue} compact />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          }

          if (entry.kind === 'revision_triggered') {
            return (
              <div
                key={entry.id}
                className="flex flex-col gap-1.5 rounded-xl border border-indigo-500/40 bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-emerald-500/10 px-4 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200">
                    <RefreshCw className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      Revision Loop Triggered: Draft {entry.iteration} → Workhorse Iteration{' '}
                      {entry.nextIteration}/2
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-400">{entry.timestamp}</span>
                </div>
                <p className="text-xs text-zinc-300">{entry.message}</p>
              </div>
            );
          }

          return (
            <div
              key={entry.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 ${
                entry.approved
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-amber-500/40 bg-amber-500/10'
              }`}
            >
              <div className="flex items-center gap-2.5 text-xs font-medium">
                {entry.approved ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                )}
                <span className={entry.approved ? 'text-emerald-200' : 'text-amber-200'}>
                  {entry.approved
                    ? `Plan finalized & approved in ${entry.iterations} pass(es) (${entry.revisionsUsed} revision(s) used).`
                    : `Plan finalized after ${entry.revisionsUsed} revision(s) with advisory notes attached below.`}
                </span>
              </div>
              <span className="font-mono text-[11px] text-zinc-400">{entry.timestamp}</span>
            </div>
          );
        })}

        {errorMessage && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Connection / Stream Notice
            </div>
            <p className="mt-1 text-amber-100/90">{errorMessage}</p>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </section>
  );
}
