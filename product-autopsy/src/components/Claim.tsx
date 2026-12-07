/**
 * The Claim component is the visual contract of the whole product:
 * every AI statement shows its epistemic status and its evidence.
 */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, CircleDashed, ArrowUpRight, ShieldAlert } from 'lucide-react';
import type { Claim, ClaimType, Source } from '../../shared/types';
import { CLAIM_LABEL, FLAG_EXPLANATION } from '../lib/format';

const SourcesContext = createContext<Source[]>([]);
export const SourcesProvider = ({ sources, children }: { sources: Source[]; children: ReactNode }) => (
  <SourcesContext.Provider value={sources}>{children}</SourcesContext.Provider>
);

const STYLE: Record<ClaimType, { cls: string; icon: ReactNode }> = {
  fact: { cls: 'text-bone border-bone/50 bg-bone/5', icon: <CheckCircle2 className="size-3" /> },
  hypothesis: { cls: 'text-amber border-amber/50 bg-amber/5', icon: <CircleDashed className="size-3" /> },
  recommendation: { cls: 'text-crimson border-crimson/50 bg-crimson/5', icon: <ArrowUpRight className="size-3" /> },
};

export function ClaimBadge({ type, compact = false }: { type: ClaimType; compact?: boolean }) {
  const s = STYLE[type];
  return (
    <span className={`inline-flex items-center gap-1 border px-1.5 py-px font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap align-middle ${s.cls}`} title={CLAIM_LABEL[type]}>
      {s.icon}
      {!compact && CLAIM_LABEL[type]}
    </span>
  );
}

export function CitationChip({ id }: { id: string }) {
  const sources = useContext(SourcesContext);
  const src = sources.find((s) => s.id === id);
  const [open, setOpen] = useState(false);
  if (!src) return null;
  return (
    <span className="relative inline-block" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <a
        href={`#src-${id}`}
        onClick={(e) => {
          e.preventDefault();
          const el = document.getElementById(`src-${id}`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el?.classList.add('ring-1', 'ring-crimson');
          setTimeout(() => el?.classList.remove('ring-1', 'ring-crimson'), 1800);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="font-mono text-[10px] text-crimson hover:text-bone border border-crimson/40 hover:border-bone/50 px-1 py-px align-middle transition-colors"
        aria-label={`Source ${id}: ${src.title}`}
      >
        {id}
      </a>
      {open && (
        <span className="absolute z-30 left-0 top-full mt-1 w-72 panel bg-charcoal p-3 text-left shadow-2xl shadow-black/60" role="tooltip">
          <span className="label block mb-1">
            {src.id} · {src.publisher}
          </span>
          <span className="block text-sm text-bone font-semibold leading-snug mb-1">{src.title}</span>
          <span className="block text-xs text-ash leading-relaxed line-clamp-4">{src.snippet}</span>
        </span>
      )}
    </span>
  );
}

export function ClaimText({ claim, showBadge = true, className = '' }: { claim: Claim; showBadge?: boolean; className?: string }) {
  if (!claim?.text) return null;
  return (
    <span className={`leading-relaxed ${className}`}>
      {showBadge && (
        <>
          <ClaimBadge type={claim.type} compact />{' '}
        </>
      )}
      {claim.text}{' '}
      {claim.sourceIds.map((id) => (
        <span key={id}>
          <CitationChip id={id} />{' '}
        </span>
      ))}
      {claim.flags?.length ? (
        <span className="inline-flex align-middle text-amber cursor-help" title={claim.flags.map((f) => FLAG_EXPLANATION[f]).join('\n')} aria-label={`Verifier note: ${claim.flags.map((f) => FLAG_EXPLANATION[f]).join(' ')}`}>
          <ShieldAlert className="size-3.5" />
        </span>
      ) : null}
    </span>
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ash">
      <span className="flex items-center gap-2"><ClaimBadge type="fact" /> stated in a cited source &amp; machine-checked</span>
      <span className="flex items-center gap-2"><ClaimBadge type="hypothesis" /> model inference</span>
      <span className="flex items-center gap-2"><ClaimBadge type="recommendation" /> hypothetical advice</span>
      <span className="flex items-center gap-2"><ShieldAlert className="size-3.5 text-amber" /> changed by verifier</span>
    </div>
  );
}
