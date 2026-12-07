import { useState, type FormEvent } from 'react';
import { ArrowLeft, Download, FlaskConical, Printer, Siren, Trash2, Wand2 } from 'lucide-react';
import type { Premortem as PremortemT, PremortemInput } from '../../shared/types';
import { patternById } from '../../shared/taxonomy';
import { runPremortem } from '../lib/api';
import { navigate } from '../lib/router';
import { deletePremortem, savePremortem, usePremortems } from '../lib/storage';
import { useRunner } from '../lib/useRunner';
import { fmtDate } from '../lib/format';
import { download, premortemToMarkdown, slug } from '../lib/export';
import { RiskMatrix } from '../components/charts';
import { ClaimText, SourcesProvider } from '../components/Claim';
import { IntegrityPanel } from '../components/IntegrityPanel';
import { Progress } from '../components/Progress';
import { SourceList } from '../components/SourceList';
import { DisclaimerBar, ErrorBox, Section } from '../components/ui';

const EXAMPLE: PremortemInput = {
  idea: 'A smart countertop device that photographs what is in your fridge and suggests recipes, sold with a monthly subscription for personalised meal plans.',
  customer: 'Busy urban professionals who cook at home 3–4 nights a week',
  pricing: '$199 device + $12/month subscription',
  channel: 'Direct-to-consumer website and Instagram ads',
};
const EMPTY: PremortemInput = { idea: '', customer: '', pricing: '', channel: '' };

export function Premortem({ id, canAnalyse }: { id?: string; canAnalyse: boolean }) {
  const saved = usePremortems();
  const current = id ? saved.find((p) => p.id === id) : undefined;
  const [form, setForm] = useState<PremortemInput>(EMPTY);
  const runner = useRunner<PremortemInput, PremortemT>((input, onStage, signal) => runPremortem(input, onStage, signal));

  if (current) return <PremortemReport p={current} />;

  const set = (k: keyof PremortemInput) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const result = await runner.run(form);
    if (result) {
      savePremortem(result);
      navigate(`/premortem/${result.id}`);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-8 py-12">
      <div className="label mb-4 flex items-center gap-3"><span className="h-px w-10 bg-crimson" /> Prospective hindsight</div>
      <h1 className="font-display text-6xl md:text-7xl leading-none mb-4">Pre-mortem</h1>
      <p className="text-ash max-w-2xl mb-10">
        It’s two years from now and your product has failed. Why? Describe a new idea and we’ll simulate the most plausible failure scenarios — anchored to historical precedents that are verified against Wikipedia before they’re used.
      </p>

      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-10">
        <form onSubmit={submit} className="panel p-6 space-y-5">
          <label className="block">
            <span className="label block mb-2">The idea *</span>
            <textarea className="field min-h-32 resize-y" value={form.idea} onChange={set('idea')} maxLength={1200} required placeholder="What does it do, for whom, and why now?" />
            <span className="block text-right font-mono text-[10.5px] text-ash mt-1">{form.idea.length}/1200</span>
          </label>
          <div className="grid md:grid-cols-3 gap-4">
            <label className="block"><span className="label block mb-2">Target customer</span><input className="field" value={form.customer} onChange={set('customer')} maxLength={300} /></label>
            <label className="block"><span className="label block mb-2">Pricing</span><input className="field" value={form.pricing} onChange={set('pricing')} maxLength={300} /></label>
            <label className="block"><span className="label block mb-2">Channel</span><input className="field" value={form.channel} onChange={set('channel')} maxLength={300} /></label>
          </div>
          <div className="flex flex-wrap gap-2 justify-between">
            <button type="button" className="btn btn-ghost px-0" onClick={() => setForm(EXAMPLE)}><Wand2 className="size-4" /> Load an example idea</button>
            <button type="submit" className="btn btn-primary" disabled={form.idea.trim().length < 20 || runner.running || !canAnalyse}><FlaskConical className="size-4" /> Run pre-mortem</button>
          </div>
          {form.idea.trim().length > 0 && form.idea.trim().length < 20 && <p className="text-xs text-amber">Describe the idea in at least one full sentence.</p>}
        </form>

        <div>
          <div className="label mb-3">Previous pre-mortems</div>
          {saved.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {saved.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <a href={`#/premortem/${p.id}`} className="flex-1 min-w-0 hover:text-crimson">
                    <div className="text-sm font-semibold truncate">{p.input.idea}</div>
                    <div className="font-mono text-[10.5px] text-ash">{fmtDate(p.createdAt)} · risk {p.riskIndex}/100</div>
                  </a>
                  <button className="text-ash hover:text-crimson p-1" onClick={() => confirm('Delete this pre-mortem?') && deletePremortem(p.id)} aria-label="Delete pre-mortem"><Trash2 className="size-4" /></button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ash">None yet. Your pre-mortems are saved in this browser.</p>}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {runner.running && <Progress title="Pre-mortem in progress" lines={runner.lines} onCancel={runner.cancel} />}
        {runner.error && <ErrorBox message={runner.error} onRetry={() => runner.retry().then((r) => { if (r) { savePremortem(r); navigate(`/premortem/${r.id}`); } })} />}
      </div>
    </div>
  );
}

function PremortemReport({ p }: { p: PremortemT }) {
  const sorted = [...p.scenarios].map((s, i) => ({ s, n: i + 1 })).sort((x, y) => y.s.likelihood * y.s.impact - x.s.likelihood * x.s.impact);
  return (
    <SourcesProvider sources={p.sources}>
      <div className="mx-auto max-w-7xl px-4 md:px-8 pb-24">
        <div className="flex flex-wrap items-center gap-2 py-5 no-print">
          <a href="#/premortem" className="btn btn-ghost px-0 mr-auto"><ArrowLeft className="size-4" /> New pre-mortem</a>
          <button className="btn h-9 text-xs" onClick={() => download(`premortem-${slug(p.input.idea)}.md`, premortemToMarkdown(p))}><Download className="size-3.5" /> Markdown</button>
          <button className="btn h-9 text-xs" onClick={() => window.print()}><Printer className="size-3.5" /> Print / PDF</button>
        </div>

        <header className="border-y border-line py-10 mb-12 grid lg:grid-cols-[1fr_220px] gap-8 animate-rise">
          <div>
            <div className="label text-crimson mb-4">Pre-mortem · {fmtDate(p.createdAt)} · {p.model}</div>
            <h1 className="font-display text-4xl md:text-5xl leading-tight mb-4">{p.input.idea}</h1>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ash">
              {p.input.customer && <span><span className="label">Customer · </span>{p.input.customer}</span>}
              {p.input.pricing && <span><span className="label">Pricing · </span>{p.input.pricing}</span>}
              {p.input.channel && <span><span className="label">Channel · </span>{p.input.channel}</span>}
            </div>
            <p className="mt-6 text-lg text-bone/90 max-w-3xl">{p.summary}</p>
          </div>
          <div className="panel p-5 self-start">
            <div className="label">Risk index</div>
            <div className="font-mono text-6xl text-crimson">{p.riskIndex}</div>
            <div className="h-1.5 bg-line mt-2"><div className="h-1.5 bg-crimson" style={{ width: `${p.riskIndex}%` }} /></div>
            <p className="text-xs text-ash mt-3">Subjective AI estimate (0–100), not a probability.</p>
          </div>
        </header>

        <div className="space-y-20">
          <DisclaimerBar>All scenarios about the new idea are <span className="text-amber">AI hypotheses</span>. Only statements about historical analogues can be verified facts.</DisclaimerBar>

          <Section id="matrix" index="01" kicker="Likelihood × impact" title="Risk matrix">
            <div className="grid lg:grid-cols-[1.1fr_1fr] gap-8 items-start">
              <div className="panel p-4"><RiskMatrix scenarios={p.scenarios} /></div>
              <ol className="space-y-2">
                {sorted.map(({ s, n }) => (
                  <li key={n} className="flex items-center gap-3 text-sm">
                    <span className={`size-6 shrink-0 grid place-items-center font-mono text-[11px] font-bold text-obsidian ${s.likelihood * s.impact >= 12 ? 'bg-crimson' : s.likelihood * s.impact >= 6 ? 'bg-amber' : 'bg-ash'}`}>{n}</span>
                    <span className="flex-1">{s.title}</span>
                    <span className="font-mono text-xs text-ash">{s.likelihood}×{s.impact}</span>
                  </li>
                ))}
              </ol>
            </div>
          </Section>

          <Section id="scenarios" index="02" kicker="How it dies" title="Failure scenarios">
            <div className="grid md:grid-cols-2 gap-px bg-line border border-line">
              {p.scenarios.map((s, i) => (
                <article key={i} className="bg-obsidian p-6">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs text-crimson">#{i + 1} · {patternById(s.patternId)?.code}</span>
                    <a href={`#/dna/${s.patternId}`} className="label hover:text-crimson">{patternById(s.patternId)?.name}</a>
                  </div>
                  <h3 className="font-display text-2xl mb-3 flex gap-2"><Siren className="size-5 text-crimson shrink-0 mt-1" />{s.title}</h3>
                  <p className="text-sm text-bone/85 mb-4"><ClaimText claim={s.narrative} /></p>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div><div className="label mb-1.5">Early warnings</div><ul className="space-y-1 text-ash">{s.earlyWarnings.map((w) => <li key={w}>▲ {w}</li>)}</ul></div>
                    <div><div className="label mb-1.5">Mitigations</div><ul className="space-y-1 text-ash">{s.mitigations.map((m) => <li key={m}>✓ {m}</li>)}</ul></div>
                  </div>
                </article>
              ))}
            </div>
          </Section>

          <Section id="analogues" index="03" kicker="Verified precedents" title="Historical analogues">
            {p.analogues.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {p.analogues.map((a) => (
                  <li key={a.name} className="py-4 grid md:grid-cols-[220px_1fr] gap-3">
                    <span className="font-display text-2xl">{a.name}</span>
                    <span className="text-sm text-bone/85"><ClaimText claim={a.relevance} /></span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ash">No verifiable historical analogues were found for this idea — scenarios rely on general failure patterns only.</p>}
          </Section>

          <Section id="assumptions" index="04" kicker="Test before you build" title="Riskiest assumptions">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead><tr className="label text-left"><th className="py-2 font-normal w-1/3">Assumption</th><th className="py-2 font-normal">Cheapest test</th><th className="py-2 font-normal text-crimson">Kill criterion</th></tr></thead>
                <tbody className="divide-y divide-line border-y border-line align-top">
                  {p.assumptions.map((a) => (
                    <tr key={a.assumption}><td className="py-3 pr-4 font-semibold">{a.assumption}</td><td className="py-3 pr-4 text-bone/85">{a.test}</td><td className="py-3 text-bone/85">{a.killCriterion}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="evidence" index="05" kicker="Clickable citations" title="Evidence locker">
            <div className="mb-8"><IntegrityPanel v={p.verification} /></div>
            <SourceList sources={p.sources} />
          </Section>
        </div>
      </div>
    </SourcesProvider>
  );
}
