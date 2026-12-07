/**
 * Gemini REST client (no SDK dependency).
 *
 * - generateJson: structured output constrained by a response schema, with
 *   automatic fallback across models when one is retired / overloaded.
 * - generateGrounded: Grounding with Google Search, returning text plus the
 *   grounding metadata (real web URLs) that we turn into citable sources.
 */
import { getConfig } from './config.js';
import { HttpError } from './http.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

interface GeminiPart {
  text?: string;
  thought?: boolean;
}
export interface GroundingChunk {
  web?: { uri?: string; title?: string };
}
export interface GroundingSupport {
  segment?: { text?: string };
  groundingChunkIndices?: number[];
}
interface GeminiResponse {
  candidates?: {
    content?: { parts?: GeminiPart[] };
    finishReason?: string;
    groundingMetadata?: {
      groundingChunks?: GroundingChunk[];
      groundingSupports?: GroundingSupport[];
      webSearchQueries?: string[];
    };
  }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string; status?: string };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callModel(model: string, body: unknown, timeoutMs: number): Promise<GeminiResponse> {
  const { apiKey } = getConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => ({}))) as GeminiResponse;
    if (!res.ok) {
      const err = new Error(json.error?.message || `Gemini HTTP ${res.status}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

function textOf(resp: GeminiResponse): string {
  if (resp.promptFeedback?.blockReason) {
    throw new HttpError(422, `The AI provider declined this request (${resp.promptFeedback.blockReason}).`);
  }
  const parts = resp.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('');
}

/** Parse model JSON defensively (strip code fences / leading prose). */
export function parseJsonLoose<T>(raw: string): T {
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) s = fence[1].trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  return JSON.parse(s) as T;
}

/** Try models in order; retry once on rate-limit / overload; skip retired models. */
async function withFallback<T>(models: string[], run: (model: string) => Promise<T>): Promise<{ model: string; value: T }> {
  let lastError: unknown;
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return { model, value: await run(model) };
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number }).status;
        if (err instanceof HttpError && err.status === 422) throw err;
        if (status === 400 || status === 401 || status === 403) {
          // Bad key or invalid request: no point trying other models.
          throw new HttpError(
            502,
            status === 400
              ? `The AI provider rejected the request: ${(err as Error).message}`
              : 'The Gemini API key is missing, invalid or not permitted. Check GEMINI_API_KEY.',
          );
        }
        if ((status === 429 || status === 503 || status === 500) && attempt === 0) {
          await sleep(1500);
          continue;
        }
        break; // 404 (retired model), repeated 429/5xx, timeout, bad JSON → next model
      }
    }
  }
  const status = (lastError as { status?: number })?.status;
  if (status === 429) throw new HttpError(429, 'The free Gemini quota is exhausted for now. Please try again later.');
  throw new HttpError(502, 'The AI provider is unavailable right now. Please try again in a minute.');
}

export async function generateJson<T>(opts: {
  system: string;
  prompt: string;
  schema: object;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ model: string; data: T }> {
  const cfg = getConfig();
  if (!cfg.apiKey) throw new HttpError(503, 'GEMINI_API_KEY is not configured on the server.');
  const models = [cfg.model, ...cfg.fallbackModels.filter((m) => m !== cfg.model)];
  const body = {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: [{ role: 'user', parts: [{ text: opts.prompt }] }],
    generationConfig: {
      temperature: opts.temperature ?? 0.3,
      responseMimeType: 'application/json',
      responseSchema: opts.schema,
      maxOutputTokens: 16384,
    },
  };
  const { model, value } = await withFallback(models, async (m) => {
    const resp = await callModel(m, body, opts.timeoutMs ?? 100_000);
    const text = textOf(resp);
    if (!text) throw Object.assign(new Error('Empty model response'), { status: 502 });
    return parseJsonLoose<T>(text);
  });
  return { model, data: value };
}

export interface GroundedResult {
  model: string;
  text: string;
  chunks: GroundingChunk[];
  supports: GroundingSupport[];
  queries: string[];
}

/** Grounding with Google Search. Returns null (never throws) so the pipeline can degrade gracefully. */
export async function generateGrounded(prompt: string): Promise<{ result: GroundedResult | null; note?: string }> {
  const cfg = getConfig();
  if (!cfg.apiKey || !cfg.groundingEnabled) return { result: null, note: 'Live web search is disabled.' };
  try {
    const resp = await callModel(
      cfg.groundingModel,
      {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2 },
      },
      60_000,
    );
    const meta = resp.candidates?.[0]?.groundingMetadata;
    return {
      result: {
        model: cfg.groundingModel,
        text: textOf(resp),
        chunks: meta?.groundingChunks ?? [],
        supports: meta?.groundingSupports ?? [],
        queries: meta?.webSearchQueries ?? [],
      },
    };
  } catch (err) {
    const status = (err as { status?: number }).status;
    console.warn('[grounding] skipped:', status, (err as Error).message);
    return {
      result: null,
      note:
        status === 429
          ? 'Live web search quota exhausted; analysis used Wikipedia and Hacker News only.'
          : 'Live web search was unavailable; analysis used Wikipedia and Hacker News only.',
    };
  }
}
