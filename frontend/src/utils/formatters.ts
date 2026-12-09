import type { EventPlan, EventRequest, IssueBadgeKind, ParsedIssue } from '../types';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatTimestamp(date = new Date()): string {
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function parseIssueBadge(raw: string): ParsedIssue {
  const trimmed = raw.trim();
  const prefixes: Array<{ prefix: string; kind: IssueBadgeKind; isDeterministic: boolean }> = [
    { prefix: '[Math Check]', kind: 'Math Check', isDeterministic: true },
    { prefix: '[Schedule Check]', kind: 'Schedule Check', isDeterministic: true },
    { prefix: '[Logistics Check]', kind: 'Logistics Check', isDeterministic: true },
    { prefix: '[AI Critique]', kind: 'AI Critique', isDeterministic: false },
  ];

  for (const entry of prefixes) {
    if (trimmed.startsWith(entry.prefix)) {
      return {
        kind: entry.kind,
        isDeterministic: entry.isDeterministic,
        message: trimmed.slice(entry.prefix.length).trim(),
        raw: trimmed,
      };
    }
  }

  return {
    kind: 'Other',
    isDeterministic: false,
    message: trimmed,
    raw: trimmed,
  };
}

export function computeSlotDuration(start: string, end: string): string | null {
  const parse = (hhmm: string): number | null => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  };
  const s = parse(start);
  const e = parse(end);
  if (s === null || e === null || e <= s) return null;
  const diff = e - s;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function formatPlanAsMarkdown(
  request: EventRequest,
  plan: EventPlan,
  advisoryIssues: string[],
): string {
  const lines: string[] = [];

  lines.push(`# ${request.event_type}`);
  lines.push('');
  lines.push(`- **Date:** ${request.date}`);
  lines.push(`- **Guests:** ${request.guests}`);
  lines.push(`- **Budget Cap:** ${formatCurrency(request.budget)}`);
  lines.push(`- **Planned Total:** ${formatCurrency(plan.total_budget)}`);
  lines.push('');

  if (advisoryIssues.length > 0) {
    lines.push('## Advisory Notes');
    lines.push('');
    for (const issue of advisoryIssues) {
      lines.push(`- ${issue}`);
    }
    lines.push('');
  }

  lines.push('## Schedule Timeline');
  lines.push('');
  lines.push('| Time | Session | Notes |');
  lines.push('| --- | --- | --- |');
  for (const slot of plan.schedule) {
    const safeTitle = slot.title.replace(/\|/g, '\\|');
    const safeNotes = slot.notes.replace(/\|/g, '\\|');
    lines.push(`| ${slot.start_time} - ${slot.end_time} | ${safeTitle} | ${safeNotes} |`);
  }
  lines.push('');

  lines.push('## Budget Split');
  lines.push('');
  lines.push('| Category | Item | Cost |');
  lines.push('| --- | --- | ---: |');
  for (const item of plan.budget_items) {
    const safeCat = item.category.replace(/\|/g, '\\|');
    const safeItem = item.item.replace(/\|/g, '\\|');
    lines.push(`| ${safeCat} | ${safeItem} | ${formatCurrency(item.cost)} |`);
  }
  lines.push(`| **Total** | | **${formatCurrency(plan.total_budget)}** |`);
  lines.push('');

  lines.push('## Execution Checklist');
  lines.push('');
  for (const task of plan.checklist) {
    const check = task.done ? 'x' : ' ';
    lines.push(`- [${check}] ${task.task} _(${task.owner})_`);
  }

  return lines.join('\n');
}
