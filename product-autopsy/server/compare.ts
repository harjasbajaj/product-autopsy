/**
 * Compare two existing dossiers. Shared Failure DNA is computed deterministically;
 * the model only writes the qualitative differences and lessons, using the two
 * dossiers as its sole input (no new facts).
 */
import type { Comparison, Dossier } from '../shared/types.js';
import { patternById } from '../shared/taxonomy.js';
import { generateJson } from './gemini.js';
import { HttpError } from './http.js';
import { COMPARE_SYSTEM } from './prompts.js';
import { comparisonSchema } from './schemas.js';
import { ClaimVerifier, arr, str } from './verify.js';

/** Compact, model-friendly summary. Only verified dossier content is included. */
export function summarise(d: Dossier): string {
  const lines = [
    `PRODUCT: ${d.subject.name} (${d.subject.company}; ${d.subject.category}; launched ${d.subject.launched}; ended ${d.subject.ended}; status ${d.subject.status})`,
    `VERDICT: ${d.verdict.headline}. ${d.verdict.summary.text}`,
    `ROOT CAUSES: ${d.rootCauses.map((r) => `${r.title} [${r.patternId}, severity ${r.severity}/5]`).join('; ')}`,
    `PMF: overall ${d.pmf.overall}/10 (${d.pmf.label}); ${d.pmf.scores.map((s) => `${s.dimension} ${s.score}`).join(', ')}`,
    `FAILURE DNA: ${d.dna.map((x) => `${x.patternId} ${x.strength}`).join(', ')}`,
    `COMPETITORS: ${d.market.competitors.map((c) => c.name).join(', ') || 'n/a'}`,
    `PRICING: ${d.market.pricing.map((p) => `${p.label}: ${p.claim.text}`).join(' | ') || 'n/a'}`,
    `SENTIMENT: ${d.sentiment.overall}; ${d.sentiment.themes.map((t) => `${t.theme} (${t.stance})`).join(', ')}`,
    `TIMELINE: ${d.timeline.map((e) => `${e.date}: ${e.title}`).join(' | ')}`,
  ];
  return lines.join('\n').slice(0, 6000);
}

function assertDossier(x: unknown, label: string): Dossier {
  const d = x as Dossier;
  if (!d || typeof d !== 'object' || !d.subject?.name || !Array.isArray(d.dna) || !Array.isArray(d.rootCauses)) {
    throw new HttpError(400, `Case ${label} is not a valid autopsy report.`);
  }
  return d;
}

export async function runCompare(rawA: unknown, rawB: unknown): Promise<Comparison> {
  const a = assertDossier(rawA, 'A');
  const b = assertDossier(rawB, 'B');
  const sumA = summarise(a);
  const sumB = summarise(b);

  const strong = (d: Dossier) => new Set(d.dna.filter((x) => x.strength >= 30).map((x) => x.patternId));
  const sa = strong(a);
  const shared = [...strong(b)].filter((id) => sa.has(id) && patternById(id));

  const { data } = await generateJson<any>({
    system: COMPARE_SYSTEM,
    prompt: `CASE A\n${sumA}\n\nCASE B\n${sumB}\n\nShared Failure DNA (computed): ${shared.join(', ') || 'none'}\n\nCompare case A (${a.subject.name}) and case B (${b.subject.name}).`,
    schema: comparisonSchema,
    temperature: 0.3,
  });

  // Lessons are checked against the two summaries: figures must come from the dossiers.
  const v = new ClaimVerifier({ A: sumA, B: sumB });
  return {
    id: `${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    a: a.subject.name,
    b: b.subject.name,
    sharedPatterns: shared,
    differences: arr<any>(data?.differences, 8).map((x) => ({
      dimension: str(x?.dimension, 'Dimension', 60),
      a: str(x?.a, '—', 300),
      b: str(x?.b, '—', 300),
    })),
    lessons: arr(data?.lessons, 5)
      .map((l) => ({ ...v.claim({ ...(l as object), type: 'hypothesis' }), sourceIds: [] }))
      .filter((l) => l.text),
    verdict: str(data?.verdict, '', 600),
  };
}
