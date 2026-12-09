import type {
  CurrencyCode,
  EventPlan,
  EventRequest,
  IssueBadgeKind,
  ParsedIssue,
} from '../types';

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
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
  const currency = request.currency ?? 'INR';
  const lines: string[] = [];

  lines.push(`# ${request.event_type}`);
  lines.push('');
  lines.push(`- **Date:** ${request.date}`);
  lines.push(`- **Guests:** ${request.guests}`);
  lines.push(`- **Currency:** ${currency}`);
  lines.push(`- **Budget Cap:** ${formatCurrency(request.budget, currency)}`);
  lines.push(`- **Planned Total:** ${formatCurrency(plan.total_budget, currency)}`);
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
    lines.push(`| ${safeCat} | ${safeItem} | ${formatCurrency(item.cost, currency)} |`);
  }
  lines.push(`| **Total** | | **${formatCurrency(plan.total_budget, currency)}** |`);
  lines.push('');

  lines.push('## Execution Checklist');
  lines.push('');
  for (const task of plan.checklist) {
    const check = task.done ? 'x' : ' ';
    lines.push(`- [${check}] ${task.task} _(${task.owner})_`);
  }

  return lines.join('\n');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toIcsTimePart(hhmm: string, fallback: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return fallback;
  const hh = match[1].padStart(2, '0');
  const mm = match[2].padStart(2, '0');
  return `${hh}${mm}00`;
}

export function formatPlanAsICS(request: EventRequest, plan: EventPlan): string {
  const dateDigits = /^\d{4}-\d{2}-\d{2}$/.test(request.date)
    ? request.date.replace(/-/g, '')
    : new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const slug = request.event_type
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'event';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Agent Trio//AI Event Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(request.event_type)}`,
  ];

  const sortedSchedule = [...plan.schedule].sort((a, b) =>
    a.start_time.localeCompare(b.start_time),
  );

  sortedSchedule.forEach((slot, index) => {
    const startPart = toIcsTimePart(slot.start_time, '090000');
    const endPart = toIcsTimePart(slot.end_time, '100000');
    const description = `${slot.notes}\nEvent: ${request.event_type} (${request.guests} guests)`;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${slug}-${dateDigits}-${index + 1}@agent-trio.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${dateDigits}T${startPart}`);
    lines.push(`DTEND:${dateDigits}T${endPart}`);
    lines.push(`SUMMARY:${escapeIcsText(`${slot.title} — ${request.event_type}`)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatBudgetAsCSV(request: EventRequest, plan: EventPlan): string {
  const currency = request.currency ?? 'INR';
  const rows: string[] = ['Category,Item,Cost,Currency'];

  for (const item of plan.budget_items) {
    rows.push(
      [
        escapeCsvCell(item.category),
        escapeCsvCell(item.item),
        escapeCsvCell(item.cost),
        escapeCsvCell(currency),
      ].join(','),
    );
  }

  rows.push(
    [
      escapeCsvCell('Total'),
      escapeCsvCell(`All Line Items (${plan.budget_items.length})`),
      escapeCsvCell(plan.total_budget),
      escapeCsvCell(currency),
    ].join(','),
  );

  return rows.join('\r\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
