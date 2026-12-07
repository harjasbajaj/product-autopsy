import { useState, type FormEvent } from 'react';
import { ArrowRight, Dna, FlaskConical, GitCompareArrows, Search, Trash2, FolderOpen } from 'lucide-react';
import type { Dossier } from '../../shared/types';
import { patternById } from '../../shared/taxonomy';
import { runAutopsy } from '../lib/api';
import { navigate } from '../lib/router';
import { deleteCase, saveCase, useCases } from '../lib/storage';
import { useRunner } from '../lib/useRunner';
import { caseNumber, fmtDate } from '../lib/format';
import { Progress } from '../components/Progress';
import { ErrorBox, Empty } from '../components/ui';
import { ClaimBadge } from '../components/Claim';

const SUGGESTIONS = ['Quibi', 'Google Glass', 'Juicero', 'Google+', 'Windows Phone', 'Vine', 'MoviePass', 'Fire Phone', 'Google Stadia', 'Zune'];

export function Home({ canAnalyse }: { canAnalyse: boolean }) {
  const [query, setQuery] = useState('');
  const cases = useCases();
  const runner = useRunner<string, Dossier>((q, onStage, signal) => runAutopsy(q, onStage, signal));

  async function investigate(q: string) {
    const name = q.trim();
    if (!name || runner.running) return;
    const existing = cases.find((c) => c.query.toLowerCase() === name.toLowerCase() || c.subject.name.toLowerCase() === name.toLowerCase());
    if (existing) return navigate(`/case/${existing.id}`);
    const dossier = await runner.run(name);
    if (dossier) {
      saveCase(dossier);
      navigate(`/case/${dossier.id}`);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    investigate(query);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-8">
      {/* Hero */}
      <section className="pt-16 md:pt-24 pb-12 grid lg:grid-cols-[1.4fr_1fr] gap-10 items-end">
        <div className="animate-rise">
          <div className="label mb-6 flex items-center gap-3">
            <span className="h-px w-10 bg-crimson" /> Product failure intelligence
          </div>
          <h1 className="font-display text-[clamp(3rem,8vw,6.5rem)] leading-[0.92] tracking-tight">
            Every failed product
            <br />
            has a story. <em className="text-crimson">We dissect it.</em>
          </h1>
        </div>
        <p className="text-ash text-lg leading-relaxed animate-rise [animation-delay:120ms] max-w-md">
          Evidence-based post-mortems of failed products, discontinued services and collapsed startups — built from live sources, with every claim labelled as{' '}
          <span className="text-bone">verified fact</span>, <span className="text-amber">AI hypothesis</span> or <span className="text-crimson">recommendation</span>.
        </p>
      </section>

      {/* Search */}
      <section className="animate-rise [animation-delay:200ms]">
        <form onSubmit={onSubmit} className="panel flex flex-col sm:flex-row items-stretch" role="search">
          <label htmlFor="q" className="sr-only">Product, service or startup</label>
          <div className="flex items-center flex-1 px-4">
            <Search className="size-5 text-ash shrink-0" />
            <input
              id="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={100}
              placeholder="Name a failed product, service or startup…"
              className="w-full bg-transparent px-3 py-5 text-lg md:text-xl placeholder:text-ash/60 focus:outline-none"
              autoComplete="off"
              disabled={runner.running}
            />
          </div>
          <button type="submit" className="btn btn-primary h-auto py-4 sm:py-0 px-8 text-[13px] uppercase tracking-[0.16em]" disabled={!query.trim() || runner.running || !canAnalyse}>
            Begin autopsy <ArrowRight className="size-4" />
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <span className="label mr-1">Case suggestions</span>
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" className="chip" onClick={() => { setQuery(s); investigate(s); }} disabled={runner.running || !canAnalyse}>
              {s}
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-4">
          {runner.running && <Progress title="Autopsy in progress" lines={runner.lines} onCancel={runner.cancel} />}
          {runner.error && <ErrorBox message={runner.error} onRetry={() => runner.retry().then((d) => { if (d) { saveCase(d); navigate(`/case/${d.id}`); } })} />}
        </div>
      </section>

      {/* Case archive */}
      <section className="mt-20">
        <div className="flex items-end justify-between border-b border-line pb-3 mb-6">
          <div>
            <div className="label mb-1">Your investigations</div>
            <h2 className="font-display text-4xl">Case archive</h2>
          </div>
          <span className="font-mono text-xs text-ash">{cases.length} on file · stored in this browser</span>
        </div>
        {cases.length === 0 ? (
          <Empty icon={<FolderOpen className="size-8" />} title="No cases on file yet">
            Run your first autopsy above. Reports are saved locally so you can reopen, compare and export them without spending API quota.
          </Empty>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-line border border-line">
            {cases.map((c, i) => (
              <article key={c.id} className="group relative bg-obsidian p-5 hover:bg-charcoal transition-colors animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
                <a href={`#/case/${c.id}`} className="absolute inset-0" aria-label={`Open case ${c.subject.name}`} />
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-[11px] text-crimson">{caseNumber(c.id)}</span>
                  <span className="label">{c.subject.status}</span>
                </div>
                <h3 className="font-display text-3xl leading-none mb-2">{c.subject.name}</h3>
                <p className="text-sm text-ash mb-4 line-clamp-2">{c.verdict.headline}</p>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {c.dna.slice(0, 3).map((d) => (
                    <span key={d.patternId} className="font-mono text-[10px] border border-line px-1.5 py-0.5 text-bone/80" title={patternById(d.patternId)?.name}>
                      {patternById(d.patternId)?.code}
                    </span>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs text-ash">
                  <span>{fmtDate(c.createdAt)}</span>
                  <span className="flex items-center gap-3">
                    <span className="flex items-center gap-1.5"><ClaimBadge type="fact" compact /> {c.verification.facts} facts</span>
                    <button
                      className="relative z-10 p-1 text-ash hover:text-crimson transition-colors"
                      onClick={() => { if (confirm(`Delete the case file for ${c.subject.name}?`)) deleteCase(c.id); }}
                      aria-label={`Delete case ${c.subject.name}`}
                      title="Delete case"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Capabilities */}
      <section className="mt-20 grid md:grid-cols-3 gap-px bg-line border border-line">
        {[
          { href: '#/compare', icon: GitCompareArrows, title: 'Compare two failures', body: 'Overlay the Failure DNA, fit scores and timelines of any two cases to find transferable lessons.' },
          { href: '#/premortem', icon: FlaskConical, title: 'Run a pre-mortem', body: 'Describe a new idea. We imagine its failure — grounded in verified historical precedents — before it happens.' },
          { href: '#/dna', icon: Dna, title: 'Explore Failure DNA', body: 'Twelve recurring strategic failure patterns, and how often each appears across your case archive.' },
        ].map((f) => (
          <a key={f.href} href={f.href} className="group bg-obsidian p-7 hover:bg-charcoal transition-colors">
            <f.icon className="size-6 text-crimson mb-6" />
            <h3 className="font-display text-3xl mb-2">{f.title}</h3>
            <p className="text-sm text-ash leading-relaxed mb-6">{f.body}</p>
            <span className="label text-bone group-hover:text-crimson flex items-center gap-2">Open <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" /></span>
          </a>
        ))}
      </section>
    </div>
  );
}
