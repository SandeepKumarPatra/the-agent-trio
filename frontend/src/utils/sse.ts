import type { EventRequest, PlannerSSEEvent } from '../types';

/**
 * Streams SSE events from POST /api/plan using fetch() + ReadableStream reader,
 * since native EventSource only supports GET requests.
 */
export async function streamEventPlan(
  request: EventRequest,
  onEvent: (event: PlannerSSEEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch('/api/plan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(request),
    signal,
  });

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const text = await response.text();
      if (text) {
        try {
          const parsed = JSON.parse(text) as { detail?: unknown; message?: string };
          if (typeof parsed.detail === 'string') {
            detail = parsed.detail;
          } else if (typeof parsed.message === 'string') {
            detail = parsed.message;
          } else {
            detail = text;
          }
        } catch {
          detail = text;
        }
      }
    } catch {
      // Ignore response read failure
    }
    throw new Error(detail);
  }

  if (!response.body) {
    throw new Error('Streaming response body is unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const dispatchBlock = (rawBlock: string) => {
    const lines = rawBlock.split(/\r?\n/);
    let eventName = '';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(':')) continue;
      const colonIdx = line.indexOf(':');
      const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
      let value = colonIdx === -1 ? '' : line.slice(colonIdx + 1);
      if (value.startsWith(' ')) {
        value = value.slice(1);
      }

      if (field === 'event') {
        eventName = value.trim();
      } else if (field === 'data') {
        dataLines.push(value);
      }
    }

    if (dataLines.length === 0) return;

    const rawJson = dataLines.join('\n');
    const parsed = JSON.parse(rawJson) as PlannerSSEEvent;
    if (!parsed.event && eventName) {
      (parsed as { event: string }).event = eventName;
    }
    onEvent(parsed);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // Process complete SSE frames separated by blank lines (\n\n or \r\n\r\n)
    let separatorMatch: RegExpExecArray | null;
    const separatorRegex = /\r?\n\r?\n/;
    while ((separatorMatch = separatorRegex.exec(buffer)) !== null) {
      const frame = buffer.slice(0, separatorMatch.index);
      buffer = buffer.slice(separatorMatch.index + separatorMatch[0].length);
      if (frame.trim()) {
        dispatchBlock(frame);
      }
    }
  }

  // Flush remaining decoded bytes and any trailing frame
  buffer += decoder.decode();
  if (buffer.trim()) {
    dispatchBlock(buffer);
  }
}
