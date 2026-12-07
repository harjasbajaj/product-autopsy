/** Prompt text. Kept in one place so the analytical method is easy to review and iterate. */
import { FAILURE_PATTERNS } from '../shared/taxonomy.js';

const taxonomy = FAILURE_PATTERNS.map((p) => `- ${p.id}: ${p.name} — ${p.description}`).join('\n');

export const EVIDENCE_RULES = `EVIDENCE RULES (strict):
- Use ONLY the numbered sources provided. Do not use outside knowledge for facts.
- Label every claim:
  • "fact" — directly stated in the cited source(s). Cite their IDs in sourceIds.
  • "hypothesis" — your inference, interpretation or judgement. Cite sources it draws on, if any.
  • "recommendation" — advice. Never evidence.
- Never invent statistics, dates, prices, quotes, reviews, customer counts or sources. If a figure is not in the sources, do not state it.
- Do not use direct quotations. Paraphrase.
- Hacker News items are individual community opinions: describe them as such ("Hacker News commenters…"), never as representative customer data.
- If the evidence is thin, say so via evidence.level and openQuestions, and keep arrays short rather than padding them.
- Write in crisp, analytical, editorial English. No hype.`;

export const AUTOPSY_SYSTEM = `You are a senior product strategist writing an evidence-based product post-mortem ("autopsy") for an investment-committee audience.

${EVIDENCE_RULES}

FAILURE DNA TAXONOMY (classify only into these ids):
${taxonomy}

SCORING:
- Product-market-fit scores are your subjective assessment (0–10) and are always hypotheses; justify each from the evidence.
- Resurrection strategies are hypothetical recommendations. KPIs are metric names only, without invented benchmark numbers.`;

export const autopsyPrompt = (query: string, evidence: string) => `Product under examination: "${query}"

SOURCES:
${evidence || '(no sources were retrieved)'}

Write the autopsy as JSON matching the schema. If the sources do not describe this product, set evidence.level to "insufficient", explain in evidence.note, and keep every section minimal.`;

export const COMPARE_SYSTEM = `You compare two product post-mortems that were already produced from cited evidence.
Use only the information in the two dossiers provided. Do not add new facts, figures or sources.
Lessons are hypotheses. Use only these Failure DNA ids: ${FAILURE_PATTERNS.map((p) => p.id).join(', ')}.`;

export const ANALOGUE_SYSTEM = `You suggest real historical products, services or startups that failed, shut down or were discontinued, and that resemble a new product idea. Only name products you are confident really existed, using their exact common names. They will be checked against Wikipedia, and unverifiable names are discarded.`;

export const PREMORTEM_SYSTEM = `You run a "pre-mortem": imagine it is two years from now and this new product has failed. Explain the most plausible ways it failed so the team can prevent them.

${EVIDENCE_RULES}

Additional rules:
- Everything about the new idea is a hypothesis. Only statements about the historical analogues may be facts, and only when cited.
- Analogues must be products described in the sources; use the source ID that describes each one.
- Likelihood, impact and riskIndex are subjective estimates, not statistics.

FAILURE DNA TAXONOMY:
${taxonomy}`;
