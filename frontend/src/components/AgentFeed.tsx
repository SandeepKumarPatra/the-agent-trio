import { Fragment, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import type { AgentName, CurrencyCode, FeedEntry } from '../types';
import { formatCurrency, parseIssueBadge } from '../utils/formatters';
import { IssueBadgeRow } from './IssueBadge';
import { ReadinessGauge } from './ReadinessGauge';

interface AgentFeedProps {
  entries: FeedEntry[];
  activeAgent: AgentName | null;
  activeIteration: number;
  budgetCap: number;
  currency: CurrencyCode;
  isStreaming: boolean;
  errorMessage: string | null;
  readinessScore: number | null;
  scoreProgression: number[];
}

const AGENT_PIPELINE: Array<{
  name: AgentName;
  role: string;
  accent: string;
  glowColor: string;
  activeRing: string;
  icon: typeof BrainCircuit;
}> = [
  {
    name: 'Mastermind',
    role: 'Constraints & Strategy',
    accent: 'text-sky-300',
    glowColor: 'rgba(56, 189, 248, 0.35)',
    activeRing: 'border-sky-400/70 bg-sky-500/15',
    icon: BrainCircuit,
  },
  {
    name: 'Workhorse',
    role: 'Schedule, Budget & Tasks',
    accent: 'text-emerald-300',
    glowColor: 'rgba(52, 211, 153, 0.35)',
    activeRing: 'border-emerald-400/70 bg-emerald-500/15',
    icon: Hammer,
  },
  {
    name: "Devil's Advocate",
    role: 'Deterministic + AI Audit',
    accent: 'text-amber-300',
    glowColor: 'rgba(251, 191, 36, 0.35)',
    activeRing: 'border-amber-400/70 bg-amber-500/15',
    icon: ShieldAlert,
  },
];

const CARD_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 28,
};

interface PipelineConnectorProps {
  variant: 'forward' | 'bidirectional';
  forwardActive: boolean;
  forwardCompleted: boolean;
  revisionActive: boolean;
  revisionPulsing: boolean;
}

function PipelineConnector({
  variant,
  forwardActive,
  forwardCompleted,
  revisionActive,
  revisionPulsing,
}: PipelineConnectorProps) {
  const strokeColor = forwardActive
    ? '#818cf8'
    : forwardCompleted
      ? '#34d399'
      : 'rgba(82, 82, 91, 0.6)';

  return (
    <div className="hidden items-center justify-center md:flex md:w-16 lg:w-20 shrink-0">
      <svg
        width="100%"
        height="48"
        viewBox="0 0 72 48"
        fill="none"
        className="overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`fwd-grad-${variant}`} x1="0" y1="0" x2="72" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
          <linearGradient id="rev-grad" x1="72" y1="0" x2="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
        </defs>

        {/* Forward baseline */}
        <path
          d={variant === 'forward' ? 'M 2 24 L 66 24' : 'M 2 16 L 66 16'}
          stroke="rgba(63, 63, 70, 0.55)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Animated forward flow */}
        {(forwardActive || forwardCompleted) && (
          <motion.path
            d={variant === 'forward' ? 'M 2 24 L 66 24' : 'M 2 16 L 66 16'}
            stroke={forwardActive ? `url(#fwd-grad-${variant})` : strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="5 5"
            initial={{ pathLength: 0, strokeDashoffset: 0 }}
            animate={{
              pathLength: 1,
              strokeDashoffset: forwardActive ? [0, -20] : 0,
            }}
            transition={{
              pathLength: { duration: 0.45, ease: 'easeOut' },
              strokeDashoffset: {
                repeat: forwardActive ? Infinity : 0,
                duration: 0.9,
                ease: 'linear',
              },
            }}
          />
        )}

        {/* Forward arrowhead */}
        <path
          d={variant === 'forward' ? 'M 61 19 L 68 24 L 61 29' : 'M 61 11 L 68 16 L 61 21'}
          stroke={forwardActive || forwardCompleted ? '#818cf8' : 'rgba(82, 82, 91, 0.7)'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Traveling glowing data dot on forward path */}
        {forwardActive && (
          <motion.circle
            r="3.2"
            fill="#a5b4fc"
            cy={variant === 'forward' ? 24 : 16}
            initial={{ cx: 4, opacity: 0 }}
            animate={{ cx: [4, 66], opacity: [0.3, 1, 0.3] }}
            transition={{ repeat: Infinity, duration: 1.15, ease: 'easeInOut' }}
            style={{ filter: 'drop-shadow(0 0 6px rgba(129, 140, 248, 0.9))' }}
          />
        )}

        {/* Revision feedback arc (Devil's Advocate -> Workhorse) */}
        {variant === 'bidirectional' && (
          <>
            <path
              d="M 66 28 Q 36 47 6 28"
              stroke={revisionActive ? 'rgba(245, 158, 11, 0.25)' : 'rgba(63, 63, 70, 0.35)'}
              strokeWidth="1.75"
              strokeDasharray="3 3"
              fill="none"
            />
            {revisionActive && (
              <>
                <motion.path
                  d="M 66 28 Q 36 47 6 28"
                  stroke="url(#rev-grad)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeDasharray="6 5"
                  fill="none"
                  animate={{
                    strokeDashoffset: revisionPulsing ? [0, 22] : 0,
                    opacity: revisionPulsing ? [0.65, 1, 0.65] : 0.85,
                  }}
                  transition={{
                    strokeDashoffset: {
                      repeat: revisionPulsing ? Infinity : 0,
                      duration: 0.95,
                      ease: 'linear',
                    },
                    opacity: {
                      repeat: revisionPulsing ? Infinity : 0,
                      duration: 1.2,
                      ease: 'easeInOut',
                    },
                  }}
                  style={{
                    filter: 'drop-shadow(0 0 6px rgba(245, 158, 11, 0.65))',
                  }}
                />
                {/* Reverse arrow pointing back to Workhorse */}
                <path
                  d="M 10 24 L 4 28 L 9 33"
                  stroke="#fbbf24"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {revisionPulsing && (
                  <motion.circle
                    r="3.2"
                    fill="#fb7185"
                    initial={{ cx: 64, cy: 28, opacity: 0.3 }}
                    animate={{
                      cx: [64, 36, 6],
                      cy: [28, 38, 28],
                      opacity: [0.4, 1, 0.4],
                    }}
                    transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
                    style={{ filter: 'drop-shadow(0 0 6px rgba(251, 113, 133, 0.95))' }}
                  />
                )}
              </>
            )}
          </>
        )}
      </svg>
    </div>
  );
}

export function AgentFeed({
  entries,
  activeAgent,
  activeIteration,
  budgetCap,
  currency,
  isStreaming,
  errorMessage,
  readinessScore,
  scoreProgression,
}: AgentFeedProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isStreaming && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [entries.length, isStreaming]);

  const hasMastermindOutput = entries.some((e) => e.kind === 'mastermind_output');
  const hasWorkhorseOutput = entries.some((e) => e.kind === 'workhorse_output');
  const hasCritiqueOutput = entries.some((e) => e.kind === 'critique');
  const hasRevisionTriggered =
    activeIteration > 0 || entries.some((e) => e.kind === 'revision_triggered');
  const isRevisionPulsing =
    hasRevisionTriggered &&
    (isStreaming ? activeAgent === 'Workhorse' || activeAgent === "Devil's Advocate" : false);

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
              Real-time SSE stream: Mastermind ➔ Workhorse ⇄ Devil&apos;s Advocate critique loop
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {readinessScore !== null && (
              <ReadinessGauge
                score={readinessScore}
                progression={scoreProgression}
                compact
              />
            )}
            {isStreaming && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-400" />
                Live Stream
              </span>
            )}
          </div>
        </div>

        {/* 3-Node Animated Agent Pipeline */}
        <div className="mt-4 flex flex-col gap-2.5 md:flex-row md:items-center md:gap-1.5">
          {AGENT_PIPELINE.map((stage, index) => {
            const Icon = stage.icon;
            const isActive = isStreaming && activeAgent === stage.name;
            const hasOutput =
              (stage.name === 'Mastermind' && hasMastermindOutput) ||
              (stage.name === 'Workhorse' && hasWorkhorseOutput) ||
              (stage.name === "Devil's Advocate" && hasCritiqueOutput);

            return (
              <Fragment key={stage.name}>
                <motion.div
                  animate={
                    isActive
                      ? {
                          boxShadow: [
                            `0 0 0 1px ${stage.glowColor}, 0 0 12px ${stage.glowColor}`,
                            `0 0 0 2px ${stage.glowColor}, 0 0 24px ${stage.glowColor}`,
                            `0 0 0 1px ${stage.glowColor}, 0 0 12px ${stage.glowColor}`,
                          ],
                        }
                      : { boxShadow: '0 0 0 0px rgba(0,0,0,0)' }
                  }
                  transition={
                    isActive
                      ? { repeat: Infinity, duration: 1.6, ease: 'easeInOut' }
                      : { duration: 0.25 }
                  }
                  className={`relative flex flex-1 items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                    isActive
                      ? stage.activeRing
                      : hasOutput
                        ? 'border-zinc-700/80 bg-zinc-950/75'
                        : 'border-zinc-800/70 bg-zinc-950/40 opacity-75'
                  }`}
                >
                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900/95">
                    {isActive && (
                      <motion.span
                        className="absolute inset-0 rounded-lg border border-current opacity-50"
                        animate={{ scale: [1, 1.25], opacity: [0.6, 0] }}
                        transition={{ repeat: Infinity, duration: 1.3, ease: 'easeOut' }}
                      />
                    )}
                    {isActive ? (
                      <Loader2 className={`h-4 w-4 animate-spin ${stage.accent}`} />
                    ) : (
                      <Icon className={`h-4 w-4 ${stage.accent}`} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-zinc-100">
                        {stage.name}
                      </span>
                      {isActive && activeIteration > 0 && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                          Rev {activeIteration}
                        </span>
                      )}
                      {!isActive && hasOutput && (
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                      )}
                    </div>
                    <p className="truncate text-[11px] text-zinc-400">{stage.role}</p>
                  </div>
                </motion.div>

                {index === 0 && (
                  <PipelineConnector
                    variant="forward"
                    forwardActive={
                      isStreaming &&
                      (activeAgent === 'Mastermind' || activeAgent === 'Workhorse')
                    }
                    forwardCompleted={hasMastermindOutput}
                    revisionActive={false}
                    revisionPulsing={false}
                  />
                )}

                {index === 1 && (
                  <PipelineConnector
                    variant="bidirectional"
                    forwardActive={
                      isStreaming &&
                      (activeAgent === 'Workhorse' || activeAgent === "Devil's Advocate")
                    }
                    forwardCompleted={hasWorkhorseOutput && hasCritiqueOutput}
                    revisionActive={hasRevisionTriggered}
                    revisionPulsing={isRevisionPulsing}
                  />
                )}
              </Fragment>
            );
          })}
        </div>

        {/* Revision Loop Status Pill */}
        <AnimatePresence>
          {hasRevisionTriggered && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-2.5 flex items-center gap-2 text-[11px] text-amber-300/90"
            >
              <RefreshCw
                className={`h-3 w-3 ${isRevisionPulsing ? 'animate-spin' : ''}`}
              />
              <span>
                Feedback arc active: Devil&apos;s Advocate routed issues back to Workhorse for
                automated revision
              </span>
            </motion.div>
          )}
        </AnimatePresence>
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

        <AnimatePresence initial={false}>
          {entries.map((entry) => {
            if (entry.kind === 'agent_start') {
              const isRevisionWorkhorse = entry.agent === 'Workhorse' && entry.iteration > 0;
              return (
                <motion.div
                  key={entry.id}
                  layout="position"
                  initial={{ opacity: 0, y: 10, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={CARD_SPRING}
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
                </motion.div>
              );
            }

            if (entry.kind === 'mastermind_output') {
              return (
                <motion.div
                  key={entry.id}
                  layout="position"
                  initial={{ opacity: 0, y: 12, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={CARD_SPRING}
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
                </motion.div>
              );
            }

            if (entry.kind === 'workhorse_output') {
              const isRevision = entry.iteration > 0;
              const overBudget = entry.data.total_budget > budgetCap;
              return (
                <motion.div
                  key={entry.id}
                  layout="position"
                  initial={{ opacity: 0, y: 12, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={CARD_SPRING}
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
                        Workhorse{' '}
                        {isRevision
                          ? `Revised Draft (Iteration ${entry.iteration}/2)`
                          : 'Initial Draft'}
                      </span>
                      {typeof entry.readinessScore === 'number' && (
                        <span className="rounded-full border border-zinc-700/80 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
                          Readiness: {entry.readinessScore}/100
                        </span>
                      )}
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
                        {formatCurrency(entry.data.total_budget, currency)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/65 px-3 py-2">
                      <div className="text-[11px] text-zinc-400">Checklist Tasks</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-100">
                        {entry.data.checklist.length} items
                      </div>
                    </div>
                  </div>
                </motion.div>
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
                <motion.div
                  key={entry.id}
                  layout="position"
                  initial={{ opacity: 0, y: 12, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={CARD_SPRING}
                  className={`rounded-xl border p-4 ${
                    entry.data.approved
                      ? 'border-emerald-500/35 bg-emerald-950/15'
                      : 'border-amber-500/35 bg-amber-950/10'
                  }`}
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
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
                      {typeof entry.readinessScore === 'number' && (
                        <span className="rounded-full border border-zinc-700/80 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
                          Score: {entry.readinessScore}/100
                        </span>
                      )}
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
                </motion.div>
              );
            }

            if (entry.kind === 'revision_triggered') {
              return (
                <motion.div
                  key={entry.id}
                  layout="position"
                  initial={{ opacity: 0, x: -10, scale: 0.985 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  transition={CARD_SPRING}
                  className="flex flex-col gap-1.5 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-indigo-500/10 px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                      <RefreshCw className="h-3.5 w-3.5 text-amber-300" />
                      <span>
                        Revision Loop Triggered: Draft {entry.iteration} → Workhorse Iteration{' '}
                        {entry.nextIteration}/2
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-400">{entry.timestamp}</span>
                  </div>
                  <p className="text-xs text-zinc-300">{entry.message}</p>
                </motion.div>
              );
            }

            return (
              <motion.div
                key={entry.id}
                layout="position"
                initial={{ opacity: 0, y: 12, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={CARD_SPRING}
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
              </motion.div>
            );
          })}
        </AnimatePresence>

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
