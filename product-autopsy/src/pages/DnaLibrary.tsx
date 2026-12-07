import { useMemo } from 'react';
import { X } from 'lucide-react';
import { FAILURE_PATTERNS, patternById } from '../../shared/taxonomy';
import { useCases } from '../lib/storage';
import { navigate } from '../lib/router';
import { PatternFrequency } from '../components/charts';

export function DnaLibrary({ pattern }: { pattern?: string }) {
  const cases = useCases();
  const selected = pattern ? patternById(pattern) : undefined;

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    cases.forEach((c) => c.dna.filter((d) => d.strength >= 30).forEach((d) => m.set(d.patternId, (m.get(d.patternId) ?? 0) + 1)));
    return [...m.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
  }, [cases]);

  const matching = selected
    ? cases
        .map((c) => ({ c, m: c.dna.find((d) => d.patternId === selected.id) }))
        .filter((x) => x.m)
        .sort((a, b) => (b.m?.strength ?? 0) - (a.m?.strength ?? 0))
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-8 py-12">
      <div className="label mb-4 flex items-center gap-3"><span className="h-px w-10 bg-crimson" /> Taxonomy</div>
      <h1 className="font-display text-6xl md:text-7xl leading-none mb-4">Failure DNA</h1>
      <p className="text-ash max-w-2xl mb-10">
        Twelve recurring strategic failure patterns. The AI may only classify into this closed taxonomy, which keeps every case comparable. Select a pattern to see which cases in your archive carry it.
      </p>

      <div className="panel p-5 mb-12">
        <div className="flex items-center justify-between mb-2">
          <div className="label">Pattern frequency across your archive ({cases.length} cases, strength ≥ 30)</div>
        </div>
        {counts.length ? <PatternFrequency counts={counts} onSelect={(id) => navigate(`/dna/${id}`)} /> : <p className="text-sm text-ash py-10 text-center">Run a few autopsies to see which patterns recur across your cases. <a href="#/" className="text-crimson underline">Start investigating</a>.</p>}
      </div>

      {selected && (
        <div className="border border-crimson/50 bg-crimson/5 p-6 mb-12 animate-rise">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-mono text-crimson text-sm">{selected.code}</span>
              <h2 className="font-display text-4xl mt-1">{selected.name}</h2>
              <p className="text-bone/85 mt-2 max-w-2xl">{selected.description}</p>
            </div>
            <a href="#/dna" className="btn btn-ghost px-1" aria-label="Clear selection"><X className="size-5" /></a>
          </div>
          <div className="mt-6">
            <div className="label mb-2">Cases carrying this pattern</div>
            {matching.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {matching.map(({ c, m }) => (
                  <li key={c.id}>
                    <a href={`#/case/${c.id}`} className="flex items-center gap-4 py-3 hover:text-crimson">
                      <span className="font-display text-2xl flex-1">{c.subject.name}</span>
                      <span className="text-sm text-ash hidden md:block flex-[2]">{m?.rationale}</span>
                      <span className="font-mono text-sm">{m?.strength}/100</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ash">No cases in your archive carry this pattern yet.</p>}
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-line border border-line">
        {FAILURE_PATTERNS.map((p, i) => {
          const n = counts.find((c) => c.id === p.id)?.count ?? 0;
          return (
            <a key={p.id} href={`#/dna/${p.id}`} className={`group bg-obsidian p-6 hover:bg-charcoal transition-colors animate-rise ${selected?.id === p.id ? 'outline outline-1 outline-crimson -outline-offset-1' : ''}`} style={{ animationDelay: `${i * 30}ms` }}>
              <div className="flex items-center justify-between mb-5">
                <span className="font-mono text-2xl text-crimson">{p.code}</span>
                <span className="label">{n} case{n === 1 ? '' : 's'}</span>
              </div>
              <h3 className="font-display text-2xl mb-2 group-hover:text-crimson transition-colors">{p.name}</h3>
              <p className="text-sm text-ash mb-4">{p.description}</p>
              <ul className="space-y-1">{p.signals.map((s) => <li key={s} className="font-mono text-[11px] text-bone/70">› {s}</li>)}</ul>
            </a>
          );
        })}
      </div>
    </div>
  );
}
