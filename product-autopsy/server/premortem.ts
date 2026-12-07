/**
 * Pre-mortem pipeline for a new product idea:
 *   1. Model proposes candidate historical analogues (names only).
 *   2. Each name is verified against Wikipedia — unverifiable names are dropped
 *      ("propose, then verify": the model cannot introduce a fake precedent).
 *   3. Optional Google-Search grounding adds web evidence on similar failures.
 *   4. Model writes failure scenarios grounded in the verified evidence.
 */
import type { Premortem, PremortemInput } from '../shared/types.js';
import { PATTERN_IDS } from '../shared/taxonomy.js';
import { EvidenceBuilder, addGroundedSources, evidenceForPrompt } from './evidence.js';
import { generateJson } from './gemini.js';
import { ANALOGUE_SYSTEM, PREMORTEM_SYSTEM } from './prompts.js';
import { analogueCandidatesSchema, premortemSchema } from './schemas.js';
import { verifyWikipediaTitle } from './sources/wikipedia.js';
import { ClaimVerifier, arr, num, str } from './verify.js';

const describe = (i: PremortemInput) =>
  [`Idea: ${i.idea}`, `Target customer: ${i.customer || 'not specified'}`, `Pricing / business model: ${i.pricing || 'not specified'}`, `Go-to-market channel: ${i.channel || 'not specified'}`].join('\n');

export async function runPremortem(input: PremortemInput, onStage: (s: string, d?: string) => void): Promise<Premortem> {
  const b = new EvidenceBuilder();

  onStage('Searching for historical precedents');
  const { data: cand } = await generateJson<{ candidates?: string[] }>({
    system: ANALOGUE_SYSTEM,
    prompt: `${describe(input)}\n\nName 4–6 real products or startups that tried something similar and failed, shut down or were discontinued.`,
    schema: analogueCandidatesSchema,
    temperature: 0.4,
    timeoutMs: 40_000,
  });
  const names = arr<string>(cand?.candidates, 6)
    .map((n) => str(n, '', 80))
    .filter(Boolean);

  onStage('Verifying precedents against Wikipedia', `${names.length} candidates`);
  const verified = await Promise.all(names.map((n) => verifyWikipediaTitle(n).catch(() => null)));
  let kept = 0;
  verified.forEach((doc) => {
    if (doc && b.addWiki(doc)) kept++;
  });
  const dropped = names.length - kept;
  if (dropped > 0) b.note(`${dropped} AI-suggested precedent(s) could not be verified on Wikipedia and were discarded.`);

  onStage('Searching the live web', 'Google Search grounding');
  await addGroundedSources(
    b,
    `Find real startups or products similar to the following idea that failed or shut down, and the documented reasons why. Include names, dates and specific reasons.\n${describe(input)}`,
  );

  const pack = b.build();
  onStage('Simulating failure scenarios', `${pack.sources.length} sources`);
  const { prompt, seen } = evidenceForPrompt(pack, 35_000);
  const { model, data } = await generateJson<any>({
    system: PREMORTEM_SYSTEM,
    prompt: `NEW PRODUCT IDEA\n${describe(input)}\n\nSOURCES ABOUT HISTORICAL ANALOGUES:\n${prompt || '(none retrieved)'}\n\nWrite the pre-mortem as JSON.`,
    schema: premortemSchema,
    temperature: 0.4,
  });

  onStage('Verifying citations');
  const v = new ClaimVerifier(seen);
  const validIds = new Set(Object.keys(seen));
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    model,
    input,
    summary: str(data?.summary, '', 600),
    riskIndex: num(data?.riskIndex, 0, 100, 50),
    scenarios: arr<any>(data?.scenarios, 7)
      .filter((s) => PATTERN_IDS.includes(String(s?.patternId)))
      .map((s) => ({
        title: str(s?.title, 'Scenario', 160),
        patternId: String(s.patternId),
        likelihood: num(s?.likelihood, 1, 5, 3),
        impact: num(s?.impact, 1, 5, 3),
        narrative: v.claim({ ...(s?.narrative ?? {}), type: 'hypothesis' }),
        earlyWarnings: arr(s?.earlyWarnings, 4).map((x) => str(x, '', 200)).filter(Boolean),
        mitigations: arr(s?.mitigations, 4).map((x) => str(x, '', 200)).filter(Boolean),
      })),
    analogues: arr<any>(data?.analogues, 6)
      .map((a) => ({ name: str(a?.name, '', 100), sourceId: str(a?.sourceId, '', 6).toUpperCase(), relevance: v.claim(a?.relevance) }))
      .filter((a) => a.name && validIds.has(a.sourceId)),
    assumptions: arr<any>(data?.assumptions, 6).map((a) => ({
      assumption: str(a?.assumption, '', 300),
      test: str(a?.test, '', 300),
      killCriterion: str(a?.killCriterion, '', 300),
    })),
    sources: pack.sources,
    verification: v.report(pack.sources.length, pack.notes),
  };
}
