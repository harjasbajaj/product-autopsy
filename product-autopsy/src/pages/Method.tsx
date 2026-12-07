/** Methodology & product thinking — the "show your work" page for reviewers. */
import { BookOpen, Braces, Globe, MessagesSquare, ShieldCheck, Workflow } from 'lucide-react';
import { ClaimBadge } from '../components/Claim';

const PIPELINE = [
  { icon: BookOpen, title: 'Retrieve', body: 'Wikipedia (MediaWiki API) for the encyclopaedic record.' },
  { icon: Globe, title: 'Ground', body: 'Gemini with Google Search grounding returns real web URLs for news and analysis.' },
  { icon: MessagesSquare, title: 'Listen', body: 'Hacker News (Algolia API) for real community discussion — the only basis for sentiment.' },
  { icon: Braces, title: 'Analyse', body: 'Gemini writes a schema-constrained report, citing numbered sources S1…Sn for every claim.' },
  { icon: ShieldCheck, title: 'Verify', body: 'Server code checks citations, numbers and quotes against source text, and downgrades failures.' },
];

const GUARDRAILS = [
  ['Citation integrity', 'A claim labelled fact must cite a source that was actually retrieved. Invented source IDs are stripped; uncited “facts” become hypotheses.'],
  ['Figure check', 'Every number in a fact (years, prices, amounts) must appear in the cited source’s text. If it doesn’t, the claim is downgraded and flagged.'],
  ['Quote check', 'Quotations of four or more words must appear verbatim in the sources, so the system cannot invent customer reviews or critic quotes.'],
  ['Closed taxonomy', 'Failure patterns are restricted to 12 defined ids, so the model cannot invent categories and cases stay comparable.'],
  ['Propose, then verify', 'In pre-mortems, AI-suggested precedents are kept only if a matching Wikipedia article exists.'],
  ['Opinions labelled', 'Fit scores, risk indices and resurrection plans are always shown as hypotheses or recommendations, never as data.'],
  ['Server-side secrets', 'The Gemini key lives only in serverless functions. Input is length-limited, sanitised and rate-limited per IP.'],
];

const LIMITS = [
  'Coverage depends on what Wikipedia, the web and Hacker News say; obscure products get thin reports (flagged by the evidence level).',
  'Grounded web excerpts are Gemini’s summaries of pages, not the pages themselves — always open the link to confirm.',
  'Hacker News skews technical; it is not a representative sample of customers, and the report says so.',
  'The figure check proves a number appears in the source, not that it is used in the right context.',
  'Case files live in the browser that created them (no accounts or database in the MVP).',
];

export function Method() {
  return (
    <div className="mx-auto max-w-5xl px-4 md:px-8 py-12 pb-24">
      <div className="label mb-4 flex items-center gap-3"><span className="h-px w-10 bg-crimson" /> Methodology</div>
      <h1 className="font-display text-6xl md:text-7xl leading-none mb-6">How an autopsy is performed</h1>
      <p className="text-lg text-ash max-w-3xl mb-14">
        Generative AI is good at narrative and bad at provenance. Product Autopsy separates the two: retrieval supplies the evidence, the model supplies the analysis, and deterministic code decides which statements earn the label “fact”.
      </p>

      <h2 className="label mb-4 flex items-center gap-2"><Workflow className="size-3.5" /> Pipeline</h2>
      <ol className="grid md:grid-cols-5 gap-px bg-line border border-line mb-16">
        {PIPELINE.map((s, i) => (
          <li key={s.title} className="bg-obsidian p-5">
            <div className="flex items-center justify-between mb-4"><s.icon className="size-5 text-crimson" /><span className="font-mono text-xs text-ash">0{i + 1}</span></div>
            <div className="font-display text-2xl mb-1">{s.title}</div>
            <p className="text-xs text-ash leading-relaxed">{s.body}</p>
          </li>
        ))}
      </ol>

      <h2 className="label mb-4">Evidence standard</h2>
      <div className="grid md:grid-cols-3 gap-6 mb-16">
        <div className="border-t-2 border-bone pt-4"><ClaimBadge type="fact" /><p className="text-sm text-bone/85 mt-3">Stated in at least one retrieved source, cited, and passed the figure and quote checks.</p></div>
        <div className="border-t-2 border-amber pt-4"><ClaimBadge type="hypothesis" /><p className="text-sm text-bone/85 mt-3">The model’s interpretation. Useful, arguable, and never presented as data — including every score.</p></div>
        <div className="border-t-2 border-crimson pt-4"><ClaimBadge type="recommendation" /><p className="text-sm text-bone/85 mt-3">Counterfactual strategy. Labelled hypothetical wherever it appears.</p></div>
      </div>

      <h2 className="label mb-4">Guardrails enforced in code</h2>
      <dl className="divide-y divide-line border-y border-line mb-16">
        {GUARDRAILS.map(([t, d]) => (
          <div key={t} className="grid md:grid-cols-[220px_1fr] gap-2 py-4">
            <dt className="font-semibold">{t}</dt>
            <dd className="text-sm text-ash">{d}</dd>
          </div>
        ))}
      </dl>

      <h2 className="label mb-4">Known limitations</h2>
      <ul className="space-y-2 mb-16">
        {LIMITS.map((l) => <li key={l} className="text-sm text-bone/85 flex gap-3"><span className="text-crimson">—</span>{l}</li>)}
      </ul>

      <h2 className="label mb-4">Product framing</h2>
      <div className="grid md:grid-cols-2 gap-px bg-line border border-line">
        {[
          ['Users', 'Product managers, founders, strategy consultants and investors studying why products fail before committing to a similar bet.'],
          ['Job to be done', 'Turn scattered articles about a failure into a structured, cited, comparable post-mortem in under a minute.'],
          ['North-star metric', 'Reports where readers open at least one citation — a proxy for trusted, checkable output.'],
          ['Cost model', 'Free-tier Gemini, free public APIs and Vercel Hobby: zero marginal infrastructure cost at portfolio scale; caching avoids repeat spend.'],
        ].map(([t, d]) => (
          <div key={t} className="bg-obsidian p-6"><div className="label text-crimson mb-2">{t}</div><p className="text-sm text-bone/85">{d}</p></div>
        ))}
      </div>
    </div>
  );
}
