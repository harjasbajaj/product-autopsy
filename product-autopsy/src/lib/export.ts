/** Export reports as Markdown or JSON (client-side, no server cost). */
import type { Claim, Dossier, Premortem } from '../../shared/types';
import { patternById } from '../../shared/taxonomy';
import { CLAIM_LABEL, caseNumber } from './format';

const tag = (c: Claim) =>
  `${c.text} _[${CLAIM_LABEL[c.type]}${c.sourceIds.length ? ` · ${c.sourceIds.join(', ')}` : ''}${c.flags?.length ? ` · flagged: ${c.flags.join(', ')}` : ''}]_`;

export function dossierToMarkdown(d: Dossier): string {
  const L: string[] = [];
  L.push(`# Product Autopsy — ${d.subject.name}`, '');
  L.push(`Case ${caseNumber(d.id)} · generated ${d.createdAt} · model ${d.model}`, '');
  L.push('> Labels: **Verified fact** = stated in and checked against a cited source. **AI hypothesis** = model inference. **Recommendation** = hypothetical advice.', '');
  L.push(`| Company | Category | Launched | Ended | Status | Evidence |`, `|---|---|---|---|---|---|`);
  L.push(`| ${d.subject.company} | ${d.subject.category} | ${d.subject.launched} | ${d.subject.ended} | ${d.subject.status} | ${d.evidence.level} |`, '');
  L.push(`## Cause of death: ${d.verdict.headline}`, '', tag(d.verdict.summary), '');
  L.push('## Timeline', ...d.timeline.map((e) => `- **${e.date} — ${e.title}** (${e.phase}): ${tag(e.claim)}`), '');
  L.push('## Root causes');
  d.rootCauses.forEach((r, i) => {
    L.push(`### ${i + 1}. ${r.title} — severity ${r.severity}/5 · ${patternById(r.patternId)?.name ?? r.patternId}`);
    r.claims.forEach((c) => L.push(`- ${tag(c)}`));
  });
  L.push('', `## Product–market fit: ${d.pmf.overall}/10 (${d.pmf.label}) — AI assessment`);
  d.pmf.scores.forEach((s) => L.push(`- **${s.dimension}: ${s.score}/10** — ${s.rationale.text}`));
  L.push('', '## Market & pricing');
  d.market.competitors.forEach((c) => L.push(`- **${c.name}**: ${tag(c.claim)}`));
  d.market.pricing.forEach((p) => L.push(`- **${p.label}**: ${tag(p.claim)}`));
  d.market.context.forEach((c) => L.push(`- ${tag(c)}`));
  L.push('', `## Reception & sentiment (${d.sentiment.overall})`, d.sentiment.note);
  d.sentiment.themes.forEach((t) => L.push(`- **${t.theme}** (${t.stance}, ${t.prevalence}): ${tag(t.claim)}`));
  L.push('', '## Failure DNA');
  d.dna.forEach((x) => L.push(`- **${patternById(x.patternId)?.name ?? x.patternId}** — ${x.strength}/100: ${x.rationale}`));
  L.push('', '## Resurrection plan (hypothetical)', d.resurrection.thesis, '');
  d.resurrection.strategies.forEach((s) => L.push(`### ${s.title}`, s.description, `- Why: ${s.rationale}`, `- Risk: ${s.risk}`, ''));
  d.resurrection.roadmap.forEach((p) => L.push(`**${p.phase} (${p.horizon})** — objectives: ${p.objectives.join('; ')}; KPIs: ${p.kpis.join('; ')}`));
  if (d.openQuestions.length) L.push('', '## Open questions', ...d.openQuestions.map((q) => `- ${q}`));
  L.push('', '## Sources', ...d.sources.map((s) => `- [${s.id}] ${s.publisher} — [${s.title}](${s.url})`));
  const v = d.verification;
  L.push('', `## Integrity report`, `${v.totalClaims} claims · ${v.facts} verified facts · ${v.hypotheses} hypotheses · ${v.recommendations} recommendations · ${v.downgraded} downgraded by verifier · ${v.sourcesCited}/${v.sourcesRetrieved} sources cited`);
  v.notes.forEach((n) => L.push(`- ${n}`));
  return L.join('\n');
}

export function premortemToMarkdown(p: Premortem): string {
  const L: string[] = [`# Pre-Mortem — ${p.input.idea.slice(0, 80)}`, '', `Generated ${p.createdAt} · model ${p.model}`, ''];
  L.push('> Everything about the new idea is an AI hypothesis. Only statements about historical analogues can be verified facts.', '');
  L.push(`**Risk index (subjective): ${p.riskIndex}/100**`, '', p.summary, '', '## Failure scenarios');
  p.scenarios.forEach((s) => {
    L.push(`### ${s.title} — likelihood ${s.likelihood}/5, impact ${s.impact}/5 · ${patternById(s.patternId)?.name ?? s.patternId}`, tag(s.narrative));
    L.push(`- Early warnings: ${s.earlyWarnings.join('; ')}`, `- Mitigations: ${s.mitigations.join('; ')}`, '');
  });
  if (p.analogues.length) L.push('## Historical analogues', ...p.analogues.map((a) => `- **${a.name}** [${a.sourceId}]: ${tag(a.relevance)}`), '');
  L.push('## Assumptions to test', '| Assumption | Test | Kill criterion |', '|---|---|---|', ...p.assumptions.map((a) => `| ${a.assumption} | ${a.test} | ${a.killCriterion} |`));
  L.push('', '## Sources', ...p.sources.map((s) => `- [${s.id}] ${s.publisher} — [${s.title}](${s.url})`));
  return L.join('\n');
}

export function download(filename: string, content: string, type = 'text/markdown') {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'report';
