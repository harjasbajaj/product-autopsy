/** Browser-side API client. All model calls happen server-side; the key never reaches the browser. */
import type { Comparison, Dossier, Premortem, PremortemInput, StreamEvent } from '../../shared/types';

export interface Health {
  ok: boolean;
  configured: boolean;
  model: string;
  grounding: string | null;
}

async function errorFrom(res: Response): Promise<Error> {
  const body = await res.json().catch(() => null);
  return new Error(body?.error ?? `Request failed (${res.status})`);
}

export async function getHealth(): Promise<Health> {
  const res = await fetch('/api/health');
  if (!res.ok) throw await errorFrom(res);
  return res.json();
}

/** POST and consume an NDJSON progress stream. */
async function streamPost<T>(url: string, body: unknown, onStage: (stage: string, detail?: string) => void, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) throw await errorFrom(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result: T | undefined;
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = done ? '' : (lines.pop() ?? '');
    for (const line of done ? lines.concat(buffer) : lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as StreamEvent<T>;
      if (event.type === 'stage') onStage(event.stage, event.detail);
      else if (event.type === 'error') throw new Error(event.error);
      else if (event.type === 'result') result = event.data;
    }
    if (done) break;
  }
  if (!result) throw new Error('The analysis ended unexpectedly. Please try again.');
  return result;
}

export const runAutopsy = (query: string, onStage: (s: string, d?: string) => void, signal?: AbortSignal) =>
  streamPost<Dossier>('/api/autopsy', { query }, onStage, signal);

export const runPremortem = (input: PremortemInput, onStage: (s: string, d?: string) => void, signal?: AbortSignal) =>
  streamPost<Premortem>('/api/premortem', input, onStage, signal);

export async function runCompare(a: Dossier, b: Dossier): Promise<Comparison> {
  // Strip bulky fields the server does not need.
  const slim = (d: Dossier) => ({ ...d, sources: [], resurrection: { thesis: '', strategies: [], roadmap: [] } });
  const res = await fetch('/api/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ a: slim(a), b: slim(b) }),
  });
  if (!res.ok) throw await errorFrom(res);
  return res.json();
}
