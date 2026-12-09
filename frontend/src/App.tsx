import { useCallback, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Bot, Sparkles } from 'lucide-react';
import { AgentFeed } from './components/AgentFeed';
import { DEMO_PRESETS, EventInputForm } from './components/EventInputForm';
import { OutputTabs } from './components/OutputTabs';
import type {
  AgentName,
  ChecklistItem,
  EventPlan,
  EventRequest,
  FeedEntry,
  FinalPlanEvent,
  PlannerSSEEvent,
} from './types';
import { formatTimestamp } from './utils/formatters';
import { streamEventPlan } from './utils/sse';

export function App() {
  const [form, setForm] = useState<EventRequest>(DEMO_PRESETS[0].request);
  const [submittedRequest, setSubmittedRequest] = useState<EventRequest>(DEMO_PRESETS[0].request);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [activeAgent, setActiveAgent] = useState<AgentName | null>(null);
  const [activeIteration, setActiveIteration] = useState<number>(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isFallbackMode, setIsFallbackMode] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [finalResult, setFinalResult] = useState<FinalPlanEvent | null>(null);
  const [initialDraftPlan, setInitialDraftPlan] = useState<EventPlan | null>(null);
  const [readinessScore, setReadinessScore] = useState<number | null>(null);
  const [scoreProgression, setScoreProgression] = useState<number[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const entryCounterRef = useRef(0);
  const capturedInitialDraftRef = useRef(false);

  const nextId = () => {
    entryCounterRef.current += 1;
    return `entry-${entryCounterRef.current}`;
  };

  const handleEvent = useCallback((evt: PlannerSSEEvent) => {
    const timestamp = formatTimestamp();
    if ('fallback' in evt && evt.fallback) {
      setIsFallbackMode(true);
    }

    switch (evt.event) {
      case 'agent_start':
        setActiveAgent(evt.agent);
        setActiveIteration(evt.iteration);
        setFeed((prev) => [
          ...prev,
          {
            id: nextId(),
            kind: 'agent_start',
            agent: evt.agent,
            iteration: evt.iteration,
            message: evt.message,
            timestamp,
          },
        ]);
        break;

      case 'agent_output':
        if (evt.agent === 'Mastermind') {
          setFeed((prev) => [
            ...prev,
            {
              id: nextId(),
              kind: 'mastermind_output',
              iteration: evt.iteration,
              data: evt.data,
              timestamp,
            },
          ]);
        } else if (evt.agent === 'Workhorse') {
          const draftPlan = evt.plan ?? evt.data;
          if (!capturedInitialDraftRef.current) {
            capturedInitialDraftRef.current = true;
            setInitialDraftPlan(draftPlan);
          }
          if (typeof evt.readiness_score === 'number') {
            setReadinessScore(evt.readiness_score);
          }
          setFeed((prev) => [
            ...prev,
            {
              id: nextId(),
              kind: 'workhorse_output',
              iteration: evt.iteration,
              data: draftPlan,
              readinessScore: evt.readiness_score,
              timestamp,
            },
          ]);
        }
        break;

      case 'critique':
        if (typeof evt.readiness_score === 'number') {
          const score = evt.readiness_score;
          setReadinessScore(score);
          setScoreProgression((prev) => [...prev, score]);
        }
        setFeed((prev) => [
          ...prev,
          {
            id: nextId(),
            kind: 'critique',
            iteration: evt.iteration,
            data: evt.data,
            deterministicIssues: evt.deterministic_issues ?? [],
            aiIssues: evt.ai_issues ?? [],
            readinessScore: evt.readiness_score,
            timestamp,
          },
        ]);
        break;

      case 'revision_triggered':
        setFeed((prev) => [
          ...prev,
          {
            id: nextId(),
            kind: 'revision_triggered',
            iteration: evt.iteration,
            nextIteration: evt.next_iteration,
            issues: evt.issues,
            message: evt.message,
            timestamp,
          },
        ]);
        break;

      case 'final_plan':
        setActiveAgent(null);
        setFinalResult(evt);
        if (evt.initial_plan) {
          setInitialDraftPlan(evt.initial_plan);
        }
        if (evt.score_progression && evt.score_progression.length > 0) {
          setScoreProgression(evt.score_progression);
          setReadinessScore(
            typeof evt.readiness_score === 'number'
              ? evt.readiness_score
              : evt.score_progression[evt.score_progression.length - 1],
          );
        } else if (typeof evt.readiness_score === 'number') {
          setReadinessScore(evt.readiness_score);
        }
        setChecklist(evt.plan.checklist.map((item) => ({ ...item })));
        setFeed((prev) => [
          ...prev,
          {
            id: nextId(),
            kind: 'final_plan',
            approved: evt.approved,
            iterations: evt.iterations,
            revisionsUsed: evt.revisions_used,
            readinessScore: evt.readiness_score,
            scoreProgression: evt.score_progression,
            timestamp,
          },
        ]);
        break;
    }
  }, []);

  const startPlanning = useCallback(
    async (request: EventRequest) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      capturedInitialDraftRef.current = false;
      setSubmittedRequest(request);
      setFeed([]);
      setFinalResult(null);
      setInitialDraftPlan(null);
      setReadinessScore(null);
      setScoreProgression([]);
      setChecklist([]);
      setErrorMessage(null);
      setIsFallbackMode(false);
      setActiveAgent('Mastermind');
      setActiveIteration(0);
      setIsStreaming(true);

      try {
        await streamEventPlan(request, handleEvent, controller.signal);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to stream plan from backend.',
          );
        }
      } finally {
        setIsStreaming(false);
        setActiveAgent(null);
      }
    },
    [handleEvent],
  );

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveAgent(null);
  }, []);

  const handleToggleChecklistItem = useCallback((index: number) => {
    setChecklist((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, done: !item.done } : item)),
    );
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#09090b] text-zinc-100">
        {/* Subtle Ambient Obsidian Glow */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
          <div className="absolute top-1/3 right-1/4 h-80 w-80 rounded-full bg-cyan-500/8 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {/* Top Bar */}
          <header className="mb-6 flex flex-col justify-between gap-4 border-b border-zinc-800/80 pb-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/40 bg-indigo-500/15 text-indigo-300 shadow-inner">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                    The Agent Trio
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700/80 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                    <Sparkles className="h-2.5 w-2.5 text-indigo-400" />
                    AI Event Planner
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  Multi-agent orchestration with deterministic Python validation &amp; revision loops
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isFallbackMode && (
                <span className="rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
                  Cached Demo Mode Active
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                  isStreaming
                    ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
                    : finalResult
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-zinc-800 bg-zinc-900/80 text-zinc-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isStreaming
                      ? 'animate-pulse bg-indigo-400'
                      : finalResult
                        ? 'bg-emerald-400'
                        : 'bg-zinc-500'
                  }`}
                />
                {isStreaming ? 'Streaming SSE' : finalResult ? 'Plan Ready' : 'Standby'}
              </span>
            </div>
          </header>

          {/* Main Content Stack */}
          <main className="space-y-6">
            <EventInputForm
              form={form}
              isStreaming={isStreaming}
              onChange={setForm}
              onSubmit={startPlanning}
              onCancel={handleCancel}
            />

            <AgentFeed
              entries={feed}
              activeAgent={activeAgent}
              activeIteration={activeIteration}
              budgetCap={submittedRequest.budget}
              currency={submittedRequest.currency ?? 'INR'}
              isStreaming={isStreaming}
              errorMessage={errorMessage}
              readinessScore={readinessScore}
              scoreProgression={scoreProgression}
            />

            {finalResult && (
              <OutputTabs
                finalResult={finalResult}
                initialDraftPlan={initialDraftPlan}
                scoreProgression={scoreProgression}
                request={submittedRequest}
                checklist={checklist}
                onToggleChecklistItem={handleToggleChecklistItem}
              />
            )}
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;
