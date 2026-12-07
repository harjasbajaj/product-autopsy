/**
 * Gemini response schemas (OpenAPI subset). Constraining output shape removes a
 * whole class of parsing failures; the verifier then checks the content.
 */
import { PATTERN_IDS } from '../shared/taxonomy.js';

const S = (description?: string) => ({ type: 'STRING', ...(description ? { description } : {}) });
const I = (description: string) => ({ type: 'INTEGER', description });
const E = (values: string[], description?: string) => ({ type: 'STRING', enum: values, ...(description ? { description } : {}) });
const A = (items: object, description?: string) => ({ type: 'ARRAY', items, ...(description ? { description } : {}) });
const O = (properties: Record<string, object>, required = Object.keys(properties)) => ({
  type: 'OBJECT',
  properties,
  required,
  propertyOrdering: Object.keys(properties),
});

const claim = (types = ['fact', 'hypothesis', 'recommendation']) =>
  O({
    text: S('One concise sentence.'),
    type: E(types, 'fact = stated in the cited sources; hypothesis = your inference; recommendation = advice'),
    sourceIds: A(S(), 'IDs like "S1" of sources that support this claim. Empty if none.'),
  });

const pattern = E(PATTERN_IDS, 'Failure DNA pattern id');

export const dossierSchema = O({
  subject: O({
    name: S('Canonical product name'),
    company: S('Company or organisation behind it, or "Unknown"'),
    category: S('Short category, e.g. "Consumer hardware"'),
    launched: S('Launch date as stated in sources, or "Unknown"'),
    ended: S('Discontinuation/shutdown date as stated in sources, or "Unknown" / "Ongoing"'),
    status: E(['discontinued', 'shut down', 'pivoted', 'acquired', 'struggling', 'active', 'unknown']),
    oneLiner: S('What it was, in one line'),
  }),
  evidence: O({
    level: E(['high', 'medium', 'low', 'insufficient'], 'How well the sources cover this product'),
    note: S('One sentence on evidence coverage and gaps'),
  }),
  verdict: O({ headline: S('Cause of death in at most 12 words'), summary: claim(['hypothesis']) }),
  timeline: A(
    O({
      date: S('Human-readable date as stated in a source'),
      sortKey: S('YYYY or YYYY-MM or YYYY-MM-DD'),
      title: S('Short event title'),
      phase: E(['concept', 'launch', 'growth', 'decline', 'shutdown', 'aftermath']),
      claim: claim(['fact', 'hypothesis']),
    }),
    '5 to 12 key lifecycle events in chronological order',
  ),
  rootCauses: A(
    O({
      title: S('Short name of the root cause'),
      patternId: pattern,
      severity: I('1 = contributing … 5 = fatal'),
      claims: A(claim(['fact', 'hypothesis']), '2–4 claims: evidence (facts) and reasoning (hypotheses)'),
    }),
    '3 to 5 root causes, most severe first',
  ),
  pmf: O({
    overall: I('0–10 overall product-market-fit assessment'),
    label: S('2–4 word label, e.g. "Weak fit"'),
    scores: A(
      O({
        dimension: E(['Problem urgency', 'Target clarity', 'Value proposition', 'Pricing fit', 'Distribution', 'Retention']),
        score: I('0–10'),
        rationale: claim(['hypothesis']),
      }),
      'Exactly one entry for each of the 6 dimensions',
    ),
  }),
  market: O({
    competitors: A(O({ name: S(), claim: claim(['fact', 'hypothesis']) }), 'Up to 5 competitors or substitutes'),
    pricing: A(O({ label: S('e.g. "Launch price"'), claim: claim(['fact', 'hypothesis']) }), 'Pricing facts; empty if not in sources'),
    context: A(claim(['fact', 'hypothesis']), '1–3 claims on market context'),
  }),
  sentiment: O({
    overall: E(['positive', 'negative', 'mixed', 'unclear']),
    themes: A(
      O({
        theme: S('Short theme, e.g. "Too expensive"'),
        stance: E(['positive', 'negative', 'mixed']),
        prevalence: E(['widely reported', 'some reports', 'isolated']),
        claim: claim(['fact', 'hypothesis']),
      }),
      '2–6 reception themes drawn from the sources',
    ),
    note: S('One sentence on how representative the sentiment evidence is'),
  }),
  dna: A(
    O({ patternId: pattern, strength: I('0–100'), rationale: S('One sentence') }),
    'Every Failure DNA pattern that applies, strongest first (2–6)',
  ),
  resurrection: O({
    thesis: S('One-sentence thesis for how this could have worked / could work now'),
    strategies: A(O({ title: S(), description: S(), rationale: S(), risk: S() }), 'Exactly 3 alternative strategies'),
    roadmap: A(
      O({ phase: S('e.g. "Phase 1 — Validate"'), horizon: S('e.g. "0–3 months"'), objectives: A(S()), kpis: A(S('Metric name, no invented numbers')) }),
      '3 phases',
    ),
  }),
  openQuestions: A(S(), '2–4 questions the available evidence cannot answer'),
});

export const comparisonSchema = O({
  differences: A(O({ dimension: S(), a: S(), b: S() }), '4–6 dimensions where they differ'),
  lessons: A(claim(['hypothesis']), '3 transferable lessons'),
  verdict: S('Two-sentence comparative verdict'),
});

export const analogueCandidatesSchema = O({
  candidates: A(S('Exact name of a real, failed or discontinued product/startup'), '4 to 6 names'),
});

export const premortemSchema = O({
  summary: S('Two-sentence summary of the idea and its riskiest assumption'),
  riskIndex: I('0–100 overall failure-risk estimate (subjective)'),
  scenarios: A(
    O({
      title: S('Failure scenario headline, written as if it already happened'),
      patternId: pattern,
      likelihood: I('1–5'),
      impact: I('1–5'),
      narrative: claim(['hypothesis']),
      earlyWarnings: A(S(), '2–3 leading indicators'),
      mitigations: A(S(), '2–3 mitigations'),
    }),
    '4 to 6 scenarios',
  ),
  analogues: A(O({ name: S(), sourceId: S('ID of the source describing this analogue'), relevance: claim(['fact', 'hypothesis']) }), 'Only analogues present in the sources'),
  assumptions: A(O({ assumption: S(), test: S('Cheapest experiment to test it'), killCriterion: S('Result that should stop or pivot the idea') }), '3–5 riskiest assumptions'),
});
