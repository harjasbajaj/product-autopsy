/**
 * Minimal, framework-agnostic HTTP helpers.
 *
 * Handlers use only Node's IncomingMessage / ServerResponse API so the same code
 * runs as a Vercel Function and inside the Vite dev server (see vite.config.ts).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { StreamEvent } from '../shared/types.js';

export type Req = IncomingMessage & { body?: unknown };
export type Res = ServerResponse;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function sendJson(res: Res, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

const MAX_BODY_BYTES = 200_000;

/** Reads a JSON body (Vercel pre-parses it; the dev server does not). */
export async function readJson<T = unknown>(req: Req): Promise<T> {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    return (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as T;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large');
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {} as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

export function clientIp(req: Req): string {
  const fwd = req.headers['x-forwarded-for'];
  const first = Array.isArray(fwd) ? fwd[0] : fwd?.split(',')[0];
  return (first || req.socket?.remoteAddress || 'unknown').trim();
}

/** Clean user text: strip control chars, collapse whitespace, enforce length. */
export function cleanText(value: unknown, field: string, max: number, required = true): string {
  if (typeof value !== 'string') {
    if (!required) return '';
    throw new HttpError(400, `${field} is required`);
  }
  const text = value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (required && text.length < 2) throw new HttpError(400, `${field} is too short`);
  if (text.length > max) throw new HttpError(400, `${field} must be ${max} characters or fewer`);
  return text;
}

// ── Rate limiting ───────────────────────────────────────────────────────────
// In-memory sliding window per IP. On Vercel this is per warm instance, which is
// enough to stop casual abuse of a free-tier key; see README for stronger options.
const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs = 10 * 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    const retryIn = Math.ceil((windowMs - (now - recent[0])) / 60_000);
    throw new HttpError(429, `Rate limit reached. Try again in about ${retryIn} minute(s).`);
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
}

export function resetRateLimits() {
  hits.clear();
}

// ── Streaming (NDJSON) ──────────────────────────────────────────────────────
export function startStream(res: Res) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  return <T>(event: StreamEvent<T>) => {
    res.write(JSON.stringify(event) + '\n');
  };
}

export function publicError(err: unknown): { status: number; message: string } {
  if (err instanceof HttpError) return { status: err.status, message: err.message };
  console.error('[api] unexpected error', err);
  return { status: 500, message: 'Something went wrong while running the analysis. Please try again.' };
}

/** Wrap a handler: method check, error mapping. */
export function route(method: 'GET' | 'POST', fn: (req: Req, res: Res) => Promise<void>) {
  return async (req: Req, res: Res) => {
    if (req.method !== method) {
      res.setHeader('Allow', method);
      return sendJson(res, 405, { error: 'Method not allowed' });
    }
    try {
      await fn(req, res);
    } catch (err) {
      const { status, message } = publicError(err);
      if (res.headersSent) {
        res.end(JSON.stringify({ type: 'error', error: message }) + '\n');
      } else {
        sendJson(res, status, { error: message });
      }
    }
  };
}
