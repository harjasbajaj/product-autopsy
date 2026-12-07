/**
 * Shared domain types used by both the API (server/) and the UI (src/).
 *
 * The central idea is the `Claim`: every sentence the AI produces is a claim
 * with an explicit epistemic status, so the UI can never blur the line
 * between evidence, inference and advice.
 */

/** Epistemic status of a single statement. */
export type ClaimType =
  /** Stated in, and checked against, at least one retrieved source. */
  | 'fact'
  /** The model's inference or interpretation. May reference sources as context. */
  | 'hypothesis'
  /** Forward-looking advice. Never evidence. */
  | 'recommendation';

/** Why the verifier changed or annotated a claim. */
export type VerificationFlag =
  | 'uncited' // labelled fact but cited no valid source → downgraded
  | 'figure-not-in-source' // a number in the claim was not found in the cited source text
  | 'quote-not-in-source' // a quoted phrase was not found verbatim in the cited source text
  | 'invalid-source-removed'; // cited a source ID that does not exist

export interface Claim {
  text: string;
  type: ClaimType;
  sourceIds: string[];
  /** Present when the server-side verifier changed or annotated this claim. */
  flags?: VerificationFlag[];
}

export type SourceKind = 'wikipedia' | 'hackernews' | 'web';

export interface Source {
  /** Stable within one report: S1, S2, … */
  id: string;
  kind: SourceKind;
  title: string;
  url: string;
  publisher: string;
  /** Short excerpt shown in the UI (the full text stays server-side). */
  snippet: string;
  retrievedAt: string;
  /** Kind-specific metadata, e.g. Hacker News points / comment counts / date. */
  meta?: Record<string, string | number>;
}

export type LifecyclePhase = 'concept' | 'launch' | 'growth' | 'decline' | 'shutdown' | 'aftermath';

export interface TimelineEvent {
  /** Human-readable date, e.g. "April 2020". */
  date: string;
  /** Sortable key: YYYY or YYYY-MM or YYYY-MM-DD. */
  sortKey: string;
  title: string;
  phase: LifecyclePhase;
  claim: Claim;
}

export interface RootCause {
  title: string;
  /** Failure DNA pattern id (see shared/taxonomy.ts). */
  patternId: string;
  /** 1 (contributing) … 5 (fatal). */
  severity: number;
  claims: Claim[];
}

export type PmfDimension =
  | 'Problem urgency'
  | 'Target clarity'
  | 'Value proposition'
  | 'Pricing fit'
  | 'Distribution'
  | 'Retention';

export interface PmfScore {
  dimension: PmfDimension;
  /** 0–10. Always an AI assessment (hypothesis), never a measured statistic. */
  score: number;
  rationale: Claim;
}

export interface Competitor {
  name: string;
  claim: Claim;
}

export interface PricingPoint {
  label: string;
  claim: Claim;
}

export type Stance = 'positive' | 'negative' | 'mixed';
export type Prevalence = 'widely reported' | 'some reports' | 'isolated';

export interface SentimentTheme {
  theme: string;
  stance: Stance;
  prevalence: Prevalence;
  claim: Claim;
}

export interface DnaMatch {
  patternId: string;
  /** 0–100 strength of match (AI assessment). */
  strength: number;
  rationale: string;
}

export interface Strategy {
  title: string;
  description: string;
  rationale: string;
  risk: string;
}

export interface RoadmapPhase {
  phase: string;
  horizon: string;
  objectives: string[];
  kpis: string[];
}

export type EvidenceLevel = 'high' | 'medium' | 'low' | 'insufficient';

export interface VerificationReport {
  totalClaims: number;
  facts: number;
  hypotheses: number;
  recommendations: number;
  downgraded: number;
  flagged: number;
  sourcesRetrieved: number;
  sourcesCited: number;
  notes: string[];
}

export interface Dossier {
  id: string;
  query: string;
  createdAt: string;
  model: string;
  subject: {
    name: string;
    company: string;
    category: string;
    launched: string;
    ended: string;
    status: 'discontinued' | 'shut down' | 'pivoted' | 'acquired' | 'struggling' | 'active' | 'unknown';
    oneLiner: string;
  };
  evidence: { level: EvidenceLevel; note: string };
  verdict: { headline: string; summary: Claim };
  timeline: TimelineEvent[];
  rootCauses: RootCause[];
  pmf: { overall: number; label: string; scores: PmfScore[] };
  market: { competitors: Competitor[]; pricing: PricingPoint[]; context: Claim[] };
  sentiment: { overall: Stance | 'unclear'; themes: SentimentTheme[]; note: string };
  dna: DnaMatch[];
  resurrection: { thesis: string; strategies: Strategy[]; roadmap: RoadmapPhase[] };
  openQuestions: string[];
  sources: Source[];
  verification: VerificationReport;
}

export interface Comparison {
  id: string;
  createdAt: string;
  a: string;
  b: string;
  sharedPatterns: string[];
  differences: { dimension: string; a: string; b: string }[];
  lessons: Claim[];
  verdict: string;
}

export interface PremortemInput {
  idea: string;
  customer: string;
  pricing: string;
  channel: string;
}

export interface FailureScenario {
  title: string;
  patternId: string;
  /** 1–5 qualitative AI estimate. */
  likelihood: number;
  /** 1–5 qualitative AI estimate. */
  impact: number;
  narrative: Claim;
  earlyWarnings: string[];
  mitigations: string[];
}

export interface Analogue {
  name: string;
  sourceId: string;
  relevance: Claim;
}

export interface Premortem {
  id: string;
  createdAt: string;
  model: string;
  input: PremortemInput;
  summary: string;
  riskIndex: number;
  scenarios: FailureScenario[];
  analogues: Analogue[];
  assumptions: { assumption: string; test: string; killCriterion: string }[];
  sources: Source[];
  verification: VerificationReport;
}

/** Progress events streamed (NDJSON) by long-running endpoints. */
export type StreamEvent<T> =
  | { type: 'stage'; stage: string; detail?: string }
  | { type: 'result'; data: T }
  | { type: 'error'; error: string };
