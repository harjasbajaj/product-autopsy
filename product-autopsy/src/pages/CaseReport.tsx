import { useEffect, useState } from 'react';
import { ArrowLeft, Download, FileJson, GitCompareArrows, Printer, Trash2, HelpCircle, Swords, Tag, Lightbulb } from 'lucide-react';
import type { Dossier } from '../../shared/types';
import { patternById } from '../../shared/taxonomy';
import { getCase, deleteCase } from '../lib/storage';
import { navigate } from '../lib/router';
import { caseNumber, fmtDate, lifespanMonths } from '../lib/format';
import { dossierToMarkdown, download, slug } from '../lib/export';
import { ClaimBadge, ClaimText, SourcesProvider } from '../components/Claim';
import { SourceList } from '../components/SourceList';
import { IntegrityPanel } from '../components/IntegrityPanel';
import { Timeline } from '../components/Timeline';
import { DnaBars, PmfRadar } from '../components/charts';
import { DisclaimerBar, Empty, Section, SeverityMeter, Stat } from '../components/ui';

const SECTIONS = [
  ['verdict', 'Verdict'],
  ['timeline', 'Lifecycle'],
  ['causes', 'Root causes'],
  ['pmf', 'Product–market fit'],
  ['market', 'Market & pricing'],
  ['sentiment', 'Reception'],
  ['dna', 'Failure DNA'],
  ['resurrection', 'Resurrection plan'],
  ['evidence', 'Evidence'],
] as const;

function useActiveSection() {
  const [active, setActive] = useState<string>('verdict');
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-120px 0px -60% 0px' },
    );
    SECTIONS.forEach(([id]) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);
  return active;
}

export function CaseReport({ id }: { id: string }) {
  const d = getCase(id);
  if (!d) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24">
        <Empty icon={<HelpCircle className="size-8" />} title="Case file not found">
          This report isn’t in this browser’s archive (archives are stored locally). <a className="text-crimson underline" href="#/">Run a new autopsy</a>.
        </Empty>
      </div>
    );
  }
  return <Report d={d} />;
}

function Report({ d }: { d: Dossier }) {
  const active = useActiveSection();
  const months = lifespanMonths(d);
  const stanceCount = (s: string) => d.sentiment.themes.filter((t) => t.stance === s).length;
  const totalThemes = d.sentiment.themes.length || 1;

  return (
    <SourcesProvider sources={d.sources}>
      <div className="mx-auto max-w-7xl px-4 md:px-8 pb-24">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 py-5 no-print">
          <a href="#/" className="btn btn-ghost px-0 mr-auto"><ArrowLeft className="size-4" /> Case archive</a>
          <button className="btn h-9 text-xs" onClick={() => download(`autopsy-${slug(d.subject.name)}.md`, dossierToMarkdown(d))}><Download className="size-3.5" /> Markdown</button>
          <button className="btn h-9 text-xs" onClick={() => download(`autopsy-${slug(d.subject.name)}.json`, JSON.stringify(d, null, 2), 'application/json')}><FileJson className="size-3.5" /> JSON</button>
          <button className="btn h-9 text-xs" onClick={() => window.print()}><Printer className="size-3.5" /> Print / PDF</button>
          <a className="btn h-9 text-xs" href={`#/compare?a=${d.id}`}><GitCompareArrows className="size-3.5" /> Compare</a>
          <button className="btn h-9 text-xs hover:text-crimson" onClick={() => { if (confirm('Delete this case file?')) { deleteCase(d.id); navigate('/'); } }} aria-label="Delete case"><Trash2 className="size-3.5" /></button>
        </div>

        {/* Masthead */}
        <header className="border-y border-line py-10 mb-10 animate-rise">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 label mb-6">
            <span className="text-crimson">Case {caseNumber(d.id)}</span>
            <span>Filed {fmtDate(d.createdAt)}</span>
            <span>Model {d.model}</span>
            <span>Evidence: <span className={d.evidence.level === 'high' ? 'text-bone' : d.evidence.level === 'insufficient' ? 'text-crimson' : 'text-amber'}>{d.evidence.level}</span></span>
          </div>
          <h1 className="font-display text-[clamp(3rem,9vw,7.5rem)] leading-[0.9] tracking-tight">{d.subject.name}</h1>
          <p className="text-xl text-ash mt-4 max-w-3xl">{d.subject.oneLiner}</p>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-6 mt-10">
            <Stat label="Company" value={<span className="text-base">{d.subject.company}</span>} />
            <Stat label="Category" value={<span className="text-base">{d.subject.category}</span>} />
            <Stat label="Launched" value={<span className="text-base">{d.subject.launched}</span>} />
            <Stat label="Ended" value={<span className="text-base">{d.subject.ended}</span>} />
            <Stat label="Lifespan" value={months !== null ? `${months} mo` : '—'} sub={months !== null ? 'from dated timeline events' : 'not determinable'} tone="crimson" />
          </div>
          {d.evidence.note && <p className="text-sm text-ash mt-8 max-w-3xl border-l-2 border-line pl-3">{d.evidence.note}</p>}
        </header>

        <div className="grid lg:grid-cols-[200px_1fr] gap-10">
          {/* Section nav */}
          <nav className="hidden lg:block no-print" aria-label="Report sections">
            <ol className="sticky top-32 space-y-1">
              {SECTIONS.map(([id, label], i) => (
                <li key={id}>
                  <a href={`#/case/${d.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }} className={`flex gap-3 py-1.5 text-sm border-l-2 pl-3 transition-colors ${active === id ? 'border-crimson text-bone' : 'border-line text-ash hover:text-bone'}`}>
                    <span className="font-mono text-[11px] pt-0.5">{String(i + 1).padStart(2, '0')}</span> {label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="space-y-20 min-w-0">
            {/* 01 Verdict */}
            <Section id="verdict" index="01" kicker="Cause of death" title="Verdict">
              <p className="font-display text-4xl md:text-5xl leading-tight text-crimson mb-6">“{d.verdict.headline}”</p>
              <div className="text-lg text-bone/90 max-w-3xl mb-8"><ClaimText claim={d.verdict.summary} /></div>
              <IntegrityPanel v={d.verification} />
            </Section>

            {/* 02 Timeline */}
            <Section id="timeline" index="02" kicker="Interactive lifecycle" title="From launch to shutdown">
              <Timeline events={d.timeline} />
            </Section>

            {/* 03 Root causes */}
            <Section id="causes" index="03" kicker="Ranked by severity" title="Root cause analysis">
              <div className="space-y-px bg-line border border-line">
                {d.rootCauses.map((r, i) => (
                  <article key={i} className="bg-obsidian p-6 grid md:grid-cols-[56px_1fr_160px] gap-4">
                    <div className="font-display text-5xl text-ash/50 leading-none">{i + 1}</div>
                    <div>
                      <h3 className="text-xl font-semibold mb-3">{r.title}</h3>
                      <ul className="space-y-2.5">
                        {r.claims.map((c, j) => (
                          <li key={j} className="text-sm text-bone/85"><ClaimText claim={c} /></li>
                        ))}
                      </ul>
                    </div>
                    <div className="md:text-right space-y-2">
                      <div className="label">Severity</div>
                      <div className="flex md:justify-end"><SeverityMeter value={r.severity} /></div>
                      <a href={`#/dna/${r.patternId}`} className="inline-block font-mono text-[10.5px] border border-line px-2 py-1 text-bone/80 hover:border-crimson hover:text-crimson">
                        {patternById(r.patternId)?.code} · {patternById(r.patternId)?.name}
                      </a>
                    </div>
                  </article>
                ))}
                {!d.rootCauses.length && <p className="bg-obsidian p-6 text-sm text-ash">Not enough evidence to identify root causes.</p>}
              </div>
            </Section>

            {/* 04 PMF */}
            <Section id="pmf" index="04" kicker="AI assessment · not a measurement" title="Product–market fit">
              <div className="grid lg:grid-cols-[1fr_1fr] gap-8 items-start">
                <div className="panel p-4">
                  <div className="flex items-baseline justify-between px-2">
                    <div>
                      <div className="label">Overall fit</div>
                      <div className="font-mono text-5xl text-crimson">{d.pmf.overall}<span className="text-xl text-ash">/10</span></div>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-2xl">{d.pmf.label}</div>
                      <ClaimBadge type="hypothesis" />
                    </div>
                  </div>
                  {d.pmf.scores.length >= 3 ? <PmfRadar scores={d.pmf.scores} /> : <p className="text-sm text-ash p-4">Not enough evidence to score fit dimensions.</p>}
                </div>
                <ul className="divide-y divide-line border-y border-line">
                  {d.pmf.scores.map((s) => (
                    <li key={s.dimension} className="py-3.5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                      <span className="font-semibold text-sm">{s.dimension}</span>
                      <span className="font-mono text-sm">{s.score}/10</span>
                      <div className="col-span-2 h-1 bg-line"><div className="h-1 bg-crimson transition-all duration-700" style={{ width: `${s.score * 10}%` }} /></div>
                      <span className="col-span-2 text-sm text-ash"><ClaimText claim={s.rationale} showBadge={false} /></span>
                    </li>
                  ))}
                </ul>
              </div>
            </Section>

            {/* 05 Market */}
            <Section id="market" index="05" kicker="Competition & pricing" title="Market position">
              <div className="grid lg:grid-cols-2 gap-8">
                <div>
                  <div className="label mb-3 flex items-center gap-2"><Swords className="size-3.5" /> Competitors & substitutes</div>
                  {d.market.competitors.length ? (
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-line border-y border-line">
                        {d.market.competitors.map((c) => (
                          <tr key={c.name} className="align-top">
                            <td className="py-3 pr-4 font-semibold w-36">{c.name}</td>
                            <td className="py-3 text-bone/85"><ClaimText claim={c.claim} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : <p className="text-sm text-ash">No competitors are described in the retrieved sources.</p>}
                </div>
                <div>
                  <div className="label mb-3 flex items-center gap-2"><Tag className="size-3.5" /> Pricing</div>
                  {d.market.pricing.length ? (
                    <ul className="divide-y divide-line border-y border-line">
                      {d.market.pricing.map((p) => (
                        <li key={p.label} className="py-3 text-sm"><div className="font-semibold mb-1">{p.label}</div><div className="text-bone/85"><ClaimText claim={p.claim} /></div></li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-ash">No pricing information was found in the sources — none has been estimated.</p>}
                  {d.market.context.length > 0 && (
                    <div className="mt-6 space-y-2">
                      <div className="label">Market context</div>
                      {d.market.context.map((c, i) => <p key={i} className="text-sm text-bone/85"><ClaimText claim={c} /></p>)}
                    </div>
                  )}
                </div>
              </div>
            </Section>

            {/* 06 Sentiment */}
            <Section id="sentiment" index="06" kicker="From documented reception — no generated reviews" title="Customer & critic sentiment">
              <div className="grid md:grid-cols-[260px_1fr] gap-8">
                <div className="space-y-4">
                  <Stat label="Overall tone" value={<span className="capitalize">{d.sentiment.overall}</span>} tone={d.sentiment.overall === 'negative' ? 'crimson' : d.sentiment.overall === 'mixed' ? 'amber' : 'bone'} />
                  <div>
                    <div className="label mb-2">Themes by stance</div>
                    <div className="flex h-2.5 w-full bg-line">
                      <div className="bg-bone" style={{ width: `${(stanceCount('positive') / totalThemes) * 100}%` }} />
                      <div className="bg-amber" style={{ width: `${(stanceCount('mixed') / totalThemes) * 100}%` }} />
                      <div className="bg-crimson" style={{ width: `${(stanceCount('negative') / totalThemes) * 100}%` }} />
                    </div>
                    <div className="flex justify-between font-mono text-[10.5px] text-ash mt-1.5">
                      <span>{stanceCount('positive')} positive</span><span>{stanceCount('mixed')} mixed</span><span>{stanceCount('negative')} negative</span>
                    </div>
                    <p className="text-xs text-ash mt-2">Counts of themes found in sources — not a share of customers.</p>
                  </div>
                  {d.sentiment.note && <p className="text-xs text-ash border-l-2 border-amber pl-3">{d.sentiment.note}</p>}
                </div>
                <div className="grid sm:grid-cols-2 gap-px bg-line border border-line self-start">
                  {d.sentiment.themes.map((t) => (
                    <div key={t.theme} className="bg-obsidian p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold">{t.theme}</span>
                        <span className={`label ${t.stance === 'negative' ? 'text-crimson' : t.stance === 'positive' ? 'text-bone' : 'text-amber'}`}>{t.stance}</span>
                      </div>
                      <div className="label mb-2">{t.prevalence}</div>
                      <p className="text-sm text-bone/85"><ClaimText claim={t.claim} /></p>
                    </div>
                  ))}
                  {!d.sentiment.themes.length && <p className="bg-obsidian p-4 text-sm text-ash sm:col-span-2">No documented reception was found.</p>}
                </div>
              </div>
            </Section>

            {/* 07 DNA */}
            <Section id="dna" index="07" kicker="Recurring strategic failure patterns" title="Failure DNA">
              {d.dna.length ? (
                <div className="grid lg:grid-cols-2 gap-8">
                  <div className="panel p-4"><DnaBars dna={d.dna} /></div>
                  <ul className="space-y-4">
                    {d.dna.map((x) => {
                      const p = patternById(x.patternId);
                      return (
                        <li key={x.patternId} className="border-l-2 border-line hover:border-crimson pl-4 transition-colors">
                          <a href={`#/dna/${x.patternId}`} className="flex items-baseline gap-3 group">
                            <span className="font-mono text-xs text-crimson">{p?.code}</span>
                            <span className="font-semibold group-hover:text-crimson">{p?.name}</span>
                            <span className="ml-auto font-mono text-xs text-ash">{x.strength}/100</span>
                          </a>
                          <p className="text-sm text-ash mt-1">{x.rationale}</p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : <p className="text-sm text-ash">No failure patterns could be classified from the evidence.</p>}
            </Section>

            {/* 08 Resurrection */}
            <Section id="resurrection" index="08" kicker="Counterfactual strategy" title="Resurrection plan">
              <DisclaimerBar><ClaimBadge type="recommendation" /> Everything in this section is hypothetical strategy generated by AI — useful for discussion, not evidence of what would have worked.</DisclaimerBar>
              {d.resurrection.thesis && <p className="font-display text-3xl leading-snug my-8 max-w-4xl"><Lightbulb className="inline size-6 text-crimson mr-2 -mt-1" />{d.resurrection.thesis}</p>}
              <div className="grid md:grid-cols-3 gap-px bg-line border border-line">
                {d.resurrection.strategies.map((s, i) => (
                  <div key={i} className="bg-obsidian p-6">
                    <div className="label text-crimson mb-3">Strategy {String.fromCharCode(65 + i)}</div>
                    <h3 className="font-display text-2xl mb-3">{s.title}</h3>
                    <p className="text-sm text-bone/85 mb-4">{s.description}</p>
                    <dl className="text-xs space-y-2">
                      <div><dt className="label inline">Why · </dt><dd className="inline text-ash">{s.rationale}</dd></div>
                      <div><dt className="label inline">Risk · </dt><dd className="inline text-ash">{s.risk}</dd></div>
                    </dl>
                  </div>
                ))}
              </div>
              {d.resurrection.roadmap.length > 0 && (
                <div className="mt-10">
                  <div className="label mb-4">Phased roadmap</div>
                  <ol className="grid md:grid-cols-3 gap-6">
                    {d.resurrection.roadmap.map((p, i) => (
                      <li key={i} className="relative border-t-2 border-crimson pt-4">
                        <div className="flex items-baseline justify-between mb-3">
                          <span className="font-semibold">{p.phase}</span>
                          <span className="font-mono text-xs text-ash">{p.horizon}</span>
                        </div>
                        <ul className="text-sm text-bone/85 space-y-1.5 mb-3">{p.objectives.map((o) => <li key={o}>— {o}</li>)}</ul>
                        <div className="flex flex-wrap gap-1.5">{p.kpis.map((k) => <span key={k} className="font-mono text-[10.5px] border border-line px-1.5 py-0.5 text-ash">KPI · {k}</span>)}</div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </Section>

            {/* 09 Evidence */}
            <Section id="evidence" index="09" kicker="Clickable citations" title="Evidence locker" aside={<span className="font-mono text-xs text-ash">{d.sources.length} sources</span>}>
              {d.openQuestions.length > 0 && (
                <div className="panel p-5 mb-8">
                  <div className="label mb-3 flex items-center gap-2"><HelpCircle className="size-3.5" /> What the evidence can’t tell us</div>
                  <ul className="space-y-1.5 text-sm text-bone/85">{d.openQuestions.map((q) => <li key={q}>? {q}</li>)}</ul>
                </div>
              )}
              <SourceList sources={d.sources} />
            </Section>
          </div>
        </div>
      </div>
    </SourcesProvider>
  );
}
