/** Shows what the server-side verifier did — the responsible-AI layer made visible. */
import { ShieldCheck } from 'lucide-react';
import type { VerificationReport } from '../../shared/types';
import { Legend } from './Claim';

export function IntegrityPanel({ v }: { v: VerificationReport }) {
  const cells = [
    { label: 'Claims', value: v.totalClaims },
    { label: 'Verified facts', value: v.facts },
    { label: 'Hypotheses', value: v.hypotheses, amber: true },
    { label: 'Recommendations', value: v.recommendations },
    { label: 'Downgraded', value: v.downgraded, crimson: v.downgraded > 0 },
    { label: 'Sources cited', value: `${v.sourcesCited}/${v.sourcesRetrieved}` },
  ];
  return (
    <div className="panel">
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <ShieldCheck className="size-4 text-crimson" />
        <span className="label text-bone">Evidence integrity report</span>
      </div>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-px bg-line">
        {cells.map((c) => (
          <div key={c.label} className="bg-charcoal px-4 py-3">
            <div className="label">{c.label}</div>
            <div className={`font-mono text-xl mt-1 ${c.crimson ? 'text-crimson' : c.amber ? 'text-amber' : 'text-bone'}`}>{c.value}</div>
          </div>
        ))}
      </div>
      <div className="px-4 py-3 space-y-2 border-t border-line">
        <Legend />
        <p className="text-xs text-ash leading-relaxed">
          Every “fact” must cite a retrieved source, and every number and quotation in it must appear in that source’s text. Claims that fail these checks are automatically downgraded to hypotheses. Scores are AI judgements, not measurements.
        </p>
        {v.notes.map((n) => (
          <p key={n} className="text-xs text-amber">• {n}</p>
        ))}
      </div>
    </div>
  );
}
