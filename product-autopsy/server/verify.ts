/**
 * Responsible-AI guardrails, enforced in code (not just in the prompt):
 *
 * 1. Citation integrity — a claim labelled `fact` must cite at least one source
 *    that really exists in the evidence pack; otherwise it becomes a hypothesis.
 * 2. Figure check — every number (≥10, or any decimal) in a fact must literally
 *    appear in the cited source text; otherwise the claim is downgraded.
 * 3. Quote check — quoted phrases of 4+ words must appear verbatim in the cited
 *    text; otherwise the claim is downgraded and flagged.
 *
 * The UI shows every downgrade, so reviewers can see the guardrails working.
 */
import type { Claim, ClaimType, VerificationFlag, VerificationReport } from '../shared/types.js';

const CLAIM_TYPES: ClaimType[] = ['fact', 'hypothesis', 'recommendation'];

const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ');

/** Numbers worth checking: any decimal, or integers ≥ 10 (years, prices, counts). */
export function extractFigures(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    const raw = m[0].replace(/,(?=\d{3}\b)/g, '').replace(/[.,]$/, '');
    const value = Number(raw);
    if (Number.isNaN(value)) continue;
    if (raw.includes('.') || value >= 10) out.push(raw);
  }
  return [...new Set(out)];
}

/** Does `figure` occur in `haystack` as a standalone number (comma-insensitive)? */
export function figureInText(figure: string, haystack: string): boolean {
  const flat = haystack.replace(/(\d),(?=\d{3}\b)/g, '$1');
  const escaped = figure.replace('.', '\\.');
  return new RegExp(`(^|[^\\d.])${escaped}(?![\\d]|\\.\\d)`).test(flat);
}

export function extractQuotes(text: string): string[] {
  const quotes: string[] = [];
  for (const m of normalise(text).matchAll(/"([^"]+)"/g)) {
    if (m[1].trim().split(/\s+/).length >= 4) quotes.push(m[1].trim());
  }
  return quotes;
}

export class ClaimVerifier {
  private validIds: Set<string>;
  private allText: string;
  readonly cited = new Set<string>();
  private counts = { totalClaims: 0, facts: 0, hypotheses: 0, recommendations: 0, downgraded: 0, flagged: 0 };

  constructor(private seen: Record<string, string>) {
    this.validIds = new Set(Object.keys(seen));
    this.allText = Object.values(seen).join('\n');
  }

  /** Normalise and verify an untrusted claim object from the model. */
  claim(raw: unknown, defaultType: ClaimType = 'hypothesis'): Claim {
    const obj = (raw && typeof raw === 'object' ? raw : { text: String(raw ?? '') }) as Record<string, unknown>;
    const text = String(obj.text ?? '').trim();
    let type: ClaimType = CLAIM_TYPES.includes(obj.type as ClaimType) ? (obj.type as ClaimType) : defaultType;
    const flags = new Set<VerificationFlag>();

    const requested = Array.isArray(obj.sourceIds) ? obj.sourceIds.map((s) => String(s).trim().toUpperCase()) : [];
    const sourceIds = [...new Set(requested.filter((id) => this.validIds.has(id)))];
    if (sourceIds.length < new Set(requested).size) flags.add('invalid-source-removed');

    const citedText = sourceIds.map((id) => this.seen[id]).join('\n');
    let downgrade = false;

    if (type === 'fact' && sourceIds.length === 0) {
      flags.add('uncited');
      downgrade = true;
    }

    if (type !== 'recommendation') {
      const haystack = type === 'fact' ? citedText : citedText || this.allText;
      const missingFigure = extractFigures(text).some((f) => !figureInText(f, haystack) && !(type === 'hypothesis' && figureInText(f, this.allText)));
      if (missingFigure && (type === 'fact' || haystack)) {
        flags.add('figure-not-in-source');
        if (type === 'fact') downgrade = true;
      }
    }

    const quoteHaystack = normalise(citedText || this.allText);
    if (extractQuotes(text).some((q) => !quoteHaystack.includes(q))) {
      flags.add('quote-not-in-source');
      if (type === 'fact') downgrade = true;
    }

    if (downgrade) {
      type = 'hypothesis';
      this.counts.downgraded++;
    }
    if (flags.size) this.counts.flagged++;
    sourceIds.forEach((id) => this.cited.add(id));

    this.counts.totalClaims++;
    if (type === 'fact') this.counts.facts++;
    else if (type === 'hypothesis') this.counts.hypotheses++;
    else this.counts.recommendations++;

    return flags.size ? { text, type, sourceIds, flags: [...flags] } : { text, type, sourceIds };
  }

  report(sourcesRetrieved: number, notes: string[]): VerificationReport {
    return { ...this.counts, sourcesRetrieved, sourcesCited: this.cited.size, notes };
  }
}

// ── Small coercion helpers for untrusted model JSON ─────────────────────────
export const str = (v: unknown, fallback = '', max = 600): string =>
  (typeof v === 'string' ? v : v == null ? fallback : String(v)).trim().slice(0, max) || fallback;

export const num = (v: unknown, min: number, max: number, fallback = min): number => {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};

export const arr = <T = unknown>(v: unknown, max = 20): T[] => (Array.isArray(v) ? (v.slice(0, max) as T[]) : []);

export const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;
