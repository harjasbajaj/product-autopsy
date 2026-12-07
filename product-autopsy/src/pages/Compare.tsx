import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, GitCompareArrows, Loader2, Plus } from 'lucide-react';
import type { Comparison, Dossier } from '../../shared/types';
import { patternById } from '../../shared/taxonomy';
import { runAutopsy, runCompare } from '../lib/api';
import { saveCase, useCases } from '../lib/storage';
import { useRunner } from '../lib/useRunner';
import { lifespanMonths } from '../lib/format';
import { CompareRadar, GroupedBars } from '../components/charts';
import { ClaimText } from '../components/Claim';
import { Progress } from '../components/Progress';
import { DisclaimerBar, ErrorBox } from '../components/ui';

function Picker({ label, value, onChange, cases, exclude }: { label: string; value: string; onChange: (id: string) => void; cases: Dossier[]; exclude?: string }) {
  return (
    <label className="block">
      <span className="label block mb-2">{label}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select a case…</option>
        {cases.filter((c) => c.id !== exclude).map((c) => (
          <option key={c.id} value={c.id}>{c.subject.name}</option>
        ))}
      </select>
    </label>
  );
}

export function Compare({ initialA, initialB, canAnalyse }: { initialA?: string; initialB?: string; canAnalyse: boolean }) {
  const cases = useCases();
  const [a, setA] = useState(initialA ?? '');
  const [b, setB] = useState(initialB ?? '');
  const [newName, setNewName] = useState('');
  const [result, setResult] = useState<Comparison | null>(null);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const runner = useRunner<string, Dossier>((q, onStage, signal) => runAutopsy(q, onStage, signal));

  const A = cases.find((c) => c.id === a);
  const B = cases.find((c) => c.id === b);

  async function addCase(e: FormEvent) {
    e.preventDefault();
    const d = await runner.run(newName.trim());
    if (!d) return;
    saveCase(d);
    setNewName('');
    if (!a) setA(d.id);
    else if (!b) setB(d.id);
  }

  async function compare() {
    if (!A || !B) return;
    setComparing(true);
    setError(null);
    setResult(null);
    try {
      setResult(await runCompare(A, B));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setComparing(false);
    }
  }

  const pmfData = useMemo(() => {
    if (!A || !B) return [];
    return A.pmf.scores.map((s) => ({ label: s.dimension.split(' ')[0], A: s.score, B: B.pmf.scores.find((x) => x.dimension === s.dimension)?.score ?? 0 }));
  }, [A, B]);

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-8 py-12">
      <div className="label mb-4 flex items-center gap-3"><span className="h-px w-10 bg-crimson" /> Comparative pathology</div>
      <h1 className="font-display text-6xl md:text-7xl leading-none mb-4">Compare two failures</h1>
      <p className="text-ash max-w-2xl mb-10">Pick two cases from your archive. Shared Failure DNA is computed directly from both reports; the AI then writes the differences and transferable lessons using only what the two reports contain.</p>

      <div className="panel p-5 grid md:grid-cols-[1fr_auto_1fr_auto] gap-4 items-end">
        <Picker label="Case A" value={a} onChange={(v) => { setA(v); setResult(null); }} cases={cases} exclude={b} />
        <div className="hidden md:flex h-11 items-center font-display text-2xl text-crimson italic">vs</div>
        <Picker label="Case B" value={b} onChange={(v) => { setB(v); setResult(null); }} cases={cases} exclude={a} />
        <button className="btn btn-primary h-11" onClick={compare} disabled={!A || !B || comparing || !canAnalyse}>
          {comparing ? <Loader2 className="size-4 animate-spin" /> : <GitCompareArrows className="size-4" />} Compare
        </button>
      </div>

      <form onSubmit={addCase} className="mt-4 flex flex-col sm:flex-row gap-2">
        <input className="field sm:max-w-sm" placeholder={cases.length < 2 ? 'Add a case to compare, e.g. Google+' : 'Add another case…'} value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={100} disabled={runner.running} />
        <button className="btn" type="submit" disabled={!newName.trim() || runner.running || !canAnalyse}><Plus className="size-4" /> Run autopsy & add</button>
      </form>
      <div className="mt-4 space-y-4">
        {runner.running && <Progress title={`Autopsy: ${newName}`} lines={runner.lines} onCancel={runner.cancel} />}
        {runner.error && <ErrorBox message={runner.error} onRetry={() => runner.retry().then((d) => d && saveCase(d))} />}
        {error && <ErrorBox message={error} onRetry={compare} />}
      </div>

      {A && B && (
        <div className="mt-12 space-y-14 animate-rise">
          {/* Head-to-head stats */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-6 border-y border-line py-8">
            <div><div className="label text-crimson mb-2">Case A</div><a href={`#/case/${A.id}`} className="font-display text-4xl md:text-6xl leading-none hover:text-crimson">{A.subject.name}</a><p className="text-sm text-ash mt-2">{A.verdict.headline}</p></div>
            <div className="font-display italic text-3xl text-ash">vs</div>
            <div className="text-right"><div className="label mb-2">Case B</div><a href={`#/case/${B.id}`} className="font-display text-4xl md:text-6xl leading-none hover:text-crimson">{B.subject.name}</a><p className="text-sm text-ash mt-2">{B.verdict.headline}</p></div>
          </div>

          <table className="w-full text-sm">
            <thead><tr className="label text-left"><th className="py-2 font-normal">Metric</th><th className="py-2 font-normal text-crimson">{A.subject.name}</th><th className="py-2 font-normal">{B.subject.name}</th></tr></thead>
            <tbody className="divide-y divide-line border-y border-line font-mono">
              {[
                ['Launched', A.subject.launched, B.subject.launched],
                ['Ended', A.subject.ended, B.subject.ended],
                ['Lifespan (months)', lifespanMonths(A) ?? '—', lifespanMonths(B) ?? '—'],
                ['Overall fit (AI, /10)', A.pmf.overall, B.pmf.overall],
                ['Top root cause', A.rootCauses[0]?.title ?? '—', B.rootCauses[0]?.title ?? '—'],
                ['Reception', A.sentiment.overall, B.sentiment.overall],
                ['Evidence level', A.evidence.level, B.evidence.level],
                ['Verified facts / sources', `${A.verification.facts} / ${A.sources.length}`, `${B.verification.facts} / ${B.sources.length}`],
              ].map(([k, x, y]) => (
                <tr key={String(k)}><td className="py-2.5 pr-4 font-sans text-ash">{k}</td><td className="py-2.5 pr-4">{x}</td><td className="py-2.5">{y}</td></tr>
              ))}
            </tbody>
          </table>

          <div className="grid lg:grid-cols-2 gap-8">
            <div className="panel p-4"><div className="label mb-2">Failure DNA overlay</div><CompareRadar a={A.dna} b={B.dna} nameA={A.subject.name} nameB={B.subject.name} /></div>
            <div className="panel p-4"><div className="label mb-2">Product–market fit (AI assessment)</div><GroupedBars data={pmfData} nameA={A.subject.name} nameB={B.subject.name} max={10} /></div>
          </div>

          {!result && !comparing && (
            <div className="text-center">
              <button className="btn btn-primary" onClick={compare} disabled={!canAnalyse}>Generate comparative analysis <ArrowRight className="size-4" /></button>
            </div>
          )}
          {comparing && <div className="text-center label flex items-center justify-center gap-2"><Loader2 className="size-4 animate-spin text-crimson" /> Cross-examining both case files…</div>}

          {result && (
            <div className="space-y-10 animate-rise">
              <div>
                <div className="label mb-3">Shared Failure DNA (computed)</div>
                <div className="flex flex-wrap gap-2">
                  {result.sharedPatterns.length ? result.sharedPatterns.map((id) => (
                    <a key={id} href={`#/dna/${id}`} className="border border-crimson/60 px-3 py-1.5 text-sm hover:bg-crimson/10"><span className="font-mono text-crimson mr-2">{patternById(id)?.code}</span>{patternById(id)?.name}</a>
                  )) : <span className="text-sm text-ash">No strongly shared patterns — these failures had different causes.</span>}
                </div>
              </div>
              <div>
                <div className="label mb-3">Key differences</div>
                <div className="border border-line divide-y divide-line">
                  {result.differences.map((x) => (
                    <div key={x.dimension} className="grid md:grid-cols-[180px_1fr_1fr] gap-4 p-4 text-sm">
                      <div className="font-semibold">{x.dimension}</div>
                      <div className="text-bone/85"><span className="label text-crimson md:hidden">A · </span>{x.a}</div>
                      <div className="text-bone/85"><span className="label md:hidden">B · </span>{x.b}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="label mb-3">Transferable lessons</div>
                <ol className="space-y-3">{result.lessons.map((l, i) => <li key={i} className="flex gap-4"><span className="font-display text-3xl text-crimson leading-none">{i + 1}</span><span className="text-bone/90 pt-1"><ClaimText claim={l} /></span></li>)}</ol>
              </div>
              {result.verdict && <DisclaimerBar><span className="label text-amber mr-2">AI verdict</span>{result.verdict}</DisclaimerBar>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
