export type AgentName = 'Mastermind' | 'Workhorse' | "Devil's Advocate";

export type CurrencyCode = 'INR' | 'USD';

export interface EventRequest {
  event_type: string;
  date: string;
  budget: number;
  guests: number;
  currency: CurrencyCode;
}

export interface ScheduleItem {
  start_time: string;
  end_time: string;
  title: string;
  notes: string;
}

export interface BudgetItem {
  category: string;
  item: string;
  cost: number;
}

export interface ChecklistItem {
  task: string;
  owner: string;
  done: boolean;
}

export interface EventPlan {
  schedule: ScheduleItem[];
  budget_items: BudgetItem[];
  total_budget: number;
  checklist: ChecklistItem[];
}

export interface MastermindBrief {
  summary: string;
  constraints: string[];
  subtasks: string[];
  budget_guidance: string[];
}

export interface Critique {
  approved: boolean;
  issues: string[];
}

export interface AgentStartEvent {
  event: 'agent_start';
  agent: AgentName;
  iteration: number;
  message: string;
  fallback?: boolean;
}

export interface MastermindOutputEvent {
  event: 'agent_output';
  agent: 'Mastermind';
  iteration: number;
  data: MastermindBrief;
  fallback?: boolean;
}

export interface WorkhorseOutputEvent {
  event: 'agent_output';
  agent: 'Workhorse';
  iteration: number;
  data: EventPlan;
  readiness_score?: number;
  plan?: EventPlan;
  fallback?: boolean;
}

export interface CritiqueEvent {
  event: 'critique';
  agent: "Devil's Advocate";
  iteration: number;
  data: Critique;
  deterministic_issues?: string[];
  ai_issues?: string[];
  readiness_score?: number;
  plan?: EventPlan;
  fallback?: boolean;
}

export interface RevisionTriggeredEvent {
  event: 'revision_triggered';
  iteration: number;
  next_iteration: number;
  issues: string[];
  message: string;
  fallback?: boolean;
}

export interface FinalPlanEvent {
  event: 'final_plan';
  approved: boolean;
  iterations: number;
  revisions_used: number;
  plan: EventPlan;
  critique: Critique;
  readiness_score?: number;
  initial_plan?: EventPlan;
  score_progression?: number[];
  fallback?: boolean;
}

export type PlannerSSEEvent =
  | AgentStartEvent
  | MastermindOutputEvent
  | WorkhorseOutputEvent
  | CritiqueEvent
  | RevisionTriggeredEvent
  | FinalPlanEvent;

export interface DemoPreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  highlightRevision: boolean;
  request: EventRequest;
}

export type IssueBadgeKind =
  | 'Math Check'
  | 'Schedule Check'
  | 'Logistics Check'
  | 'AI Critique'
  | 'Other';

export interface ParsedIssue {
  kind: IssueBadgeKind;
  isDeterministic: boolean;
  message: string;
  raw: string;
}

export type FeedEntry =
  | {
      id: string;
      kind: 'agent_start';
      agent: AgentName;
      iteration: number;
      message: string;
      timestamp: string;
    }
  | {
      id: string;
      kind: 'mastermind_output';
      iteration: number;
      data: MastermindBrief;
      timestamp: string;
    }
  | {
      id: string;
      kind: 'workhorse_output';
      iteration: number;
      data: EventPlan;
      readinessScore?: number;
      timestamp: string;
    }
  | {
      id: string;
      kind: 'critique';
      iteration: number;
      data: Critique;
      deterministicIssues: string[];
      aiIssues: string[];
      readinessScore?: number;
      timestamp: string;
    }
  | {
      id: string;
      kind: 'revision_triggered';
      iteration: number;
      nextIteration: number;
      issues: string[];
      message: string;
      timestamp: string;
    }
  | {
      id: string;
      kind: 'final_plan';
      approved: boolean;
      iterations: number;
      revisionsUsed: number;
      readinessScore?: number;
      scoreProgression?: number[];
      timestamp: string;
    };
