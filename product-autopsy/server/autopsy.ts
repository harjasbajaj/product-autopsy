/** Product autopsy pipeline: retrieve evidence → structured analysis → verify. */
import type { Dossier, LifecyclePhase, PmfDimension, Stance } from '../shared/types.js';
import { PATTERN_IDS } from '../shared/taxonomy.js';
import { TtlCache, cacheKey } from './cache.js';
import { getConfig } from './config.js';
import { evidenceForPrompt, gatherProductEvidence, type EvidencePack } from './evidence.js';
import { generateJson } from './gemini.js';
import { HttpError } from './http.js';
import { AUTOPSY_SYSTEM, autopsyPrompt } from './prompts.js';
import { dossierSchema } from './schemas.js';
import { ClaimVerifier, arr, num, oneOf, str } from './verify.js';

const cache = new TtlCache<Dossier>(24 * 60 * 60_000, 60);
export const clearAutopsyCache = () => cache.clear();

const PHASES: LifecyclePhase[] = ['concept', 'launch', 'growth', 'decline', 'shutdown', 'aftermath'];
const DIMENSIONS: PmfDimension[] = ['Problem urgency', 'Target clarity', 'Value proposition', 'Pricing fit', 'Distribution', 'Retention'];
const STATUSES = ['discontinued', 'shut down', 'pivoted', 'acquired', 'struggling', 'active', 'unknown'] as const;
const STANCES: Stance[] = ['positive', 'negative', 'mixed'];

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Convert untrusted model JSON into a verified Dossier. Exported for unit tests. */
export function buildDossier(raw: any, query: string, pack: EvidencePack, seen: Record<string, string>, model: string): Dossier {
  const v = new ClaimVerifier(seen);
  const validPattern = (id: unknown) => PATTERN_IDS.includes(String(id));

  const scoresByDim = new Map<string, any>();
  for (const s of arr<any>(raw?.pmf?.scores, 12)) {
    if (DIMENSIONS.includes(s?.dimension) && !scoresByDim.has(s.dimension)) scoresByDim.set(s.dimension, s);
  }

  const dossier: Dossier = {
    id: newId(),
    query,
    createdAt: new Date().toISOString(),
    model,
    subject: {
      name: str(raw?.subject?.name, query, 120),
      company: str(raw?.subject?.company, 'Unknown', 120),
      category: str(raw?.subject?.category, 'Product', 80),
      launched: str(raw?.subject?.launched, 'Unknown', 60),
      ended: str(raw?.subject?.ended, 'Unknown', 60),
      status: oneOf(raw?.subject?.status, STATUSES, 'unknown'),
      oneLiner: str(raw?.subject?.oneLiner, '', 300),
    },
    evidence: {
      level: oneOf(raw?.evidence?.level, ['high', 'medium', 'low', 'insufficient'] as const, 'low'),
      note: str(raw?.evidence?.note, '', 400),
    },
    verdict: {
      headline: str(raw?.verdict?.headline, 'Cause of death undetermined', 140),
      summary: v.claim(raw?.verdict?.summary, 'hypothesis'),
    },
    timeline: arr<any>(raw?.timeline, 14)
      .map((e) => ({
        date: str(e?.date, 'Undated', 40),
        sortKey: str(e?.sortKey, '9999', 10),
        title: str(e?.title, 'Event', 120),
        phase: oneOf(e?.phase, PHASES, 'growth'),
        claim: v.claim(e?.claim),
      }))
      .filter((e) => e.claim.text)
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey)),
    rootCauses: arr<any>(raw?.rootCauses, 6)
      .filter((c) => validPattern(c?.patternId))
      .map((c) => ({
        title: str(c?.title, 'Root cause', 120),
        patternId: String(c.patternId),
        severity: num(c?.severity, 1, 5, 3),
        claims: arr(c?.claims, 5).map((x) => v.claim(x)).filter((x) => x.text),
      }))
      .sort((a, b) => b.severity - a.severity),
    pmf: {
      overall: num(raw?.pmf?.overall, 0, 10, 0),
      label: str(raw?.pmf?.label, 'Unassessed', 40),
      scores: DIMENSIONS.filter((d) => scoresByDim.has(d)).map((d) => {
        const s = scoresByDim.get(d);
        // PMF scores are always opinions — force hypothesis regardless of model label.
        return { dimension: d, score: num(s?.score, 0, 10, 0), rationale: v.claim({ ...s?.rationale, type: 'hypothesis' }) };
      }),
    },
    market: {
      competitors: arr<any>(raw?.market?.competitors, 6).map((c) => ({ name: str(c?.name, 'Competitor', 80), claim: v.claim(c?.claim) })),
      pricing: arr<any>(raw?.market?.pricing, 6).map((p) => ({ label: str(p?.label, 'Pricing', 80), claim: v.claim(p?.claim) })),
      context: arr(raw?.market?.context, 4).map((c) => v.claim(c)).filter((c) => c.text),
    },
    sentiment: {
      overall: oneOf(raw?.sentiment?.overall, ['positive', 'negative', 'mixed', 'unclear'] as const, 'unclear'),
      themes: arr<any>(raw?.sentiment?.themes, 8).map((t) => ({
        theme: str(t?.theme, 'Theme', 80),
        stance: oneOf(t?.stance, STANCES, 'mixed'),
        prevalence: oneOf(t?.prevalence, ['widely reported', 'some reports', 'isolated'] as const, 'some reports'),
        claim: v.claim(t?.claim),
      })),
      note: str(raw?.sentiment?.note, '', 300),
    },
    dna: arr<any>(raw?.dna, 12)
      .filter((d) => validPattern(d?.patternId))
      .map((d) => ({ patternId: String(d.patternId), strength: num(d?.strength, 0, 100, 50), rationale: str(d?.rationale, '', 300) }))
      .filter((d, i, all) => all.findIndex((x) => x.patternId === d.patternId) === i)
      .sort((a, b) => b.strength - a.strength),
    resurrection: {
      thesis: str(raw?.resurrection?.thesis, '', 400),
      strategies: arr<any>(raw?.resurrection?.strategies, 4).map((s) => ({
        title: str(s?.title, 'Strategy', 120),
        description: str(s?.description, '', 600),
        rationale: str(s?.rationale, '', 400),
        risk: str(s?.risk, '', 300),
      })),
      roadmap: arr<any>(raw?.resurrection?.roadmap, 4).map((p) => ({
        phase: str(p?.phase, 'Phase', 80),
        horizon: str(p?.horizon, '', 40),
        objectives: arr(p?.objectives, 5).map((o) => str(o, '', 200)).filter(Boolean),
        kpis: arr(p?.kpis, 5).map((k) => str(k, '', 120)).filter(Boolean),
      })),
    },
    openQuestions: arr(raw?.openQuestions, 5).map((q) => str(q, '', 300)).filter(Boolean),
    sources: pack.sources,
    verification: { totalClaims: 0, facts: 0, hypotheses: 0, recommendations: 0, downgraded: 0, flagged: 0, sourcesRetrieved: 0, sourcesCited: 0, notes: [] },
  };

  dossier.verification = v.report(pack.sources.length, pack.notes);
  return dossier;
}

export async function runAutopsy(query: string, onStage: (stage: string, detail?: string) => void): Promise<Dossier> {
  const key = cacheKey('autopsy', query);
  const hit = cache.get(key);
  if (hit) {
    onStage('Retrieved from case archive', 'cached analysis');
    return hit;
  }

  const pack = await gatherProductEvidence(query, onStage);
  if (pack.sources.length === 0) {
    throw new HttpError(
      404,
      `No sources could be found for "${query}". Check the spelling or try the product's full name (e.g. "Google Glass").`,
    );
  }

  onStage('Dissecting the evidence', `${pack.sources.length} sources · ${getConfig().model}`);
  const { prompt, seen } = evidenceForPrompt(pack);
  const { model, data } = await generateJson<any>({
    system: AUTOPSY_SYSTEM,
    prompt: autopsyPrompt(query, prompt),
    schema: dossierSchema,
    temperature: 0.25,
  });

  onStage('Verifying citations and figures');
  const dossier = buildDossier(data, query, pack, seen, model);
  cache.set(key, dossier);
  return dossier;
}
