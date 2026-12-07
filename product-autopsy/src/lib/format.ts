import type { ClaimType, Dossier, VerificationFlag } from '../../shared/types';

export const CLAIM_LABEL: Record<ClaimType, string> = {
  fact: 'Verified fact',
  hypothesis: 'AI hypothesis',
  recommendation: 'Recommendation',
};

export const FLAG_EXPLANATION: Record<VerificationFlag, string> = {
  uncited: 'Labelled as fact by the model but cited no source — downgraded to hypothesis.',
  'figure-not-in-source': 'Contains a number that was not found in the cited source text.',
  'quote-not-in-source': 'Contains a quotation that was not found verbatim in the sources.',
  'invalid-source-removed': 'Cited a source that does not exist; the invalid citation was removed.',
};

export const caseNumber = (id: string) => `PA-${id.replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase()}`;

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

/** Approximate lifespan in months from first launch-ish event to shutdown-ish event. */
export function lifespanMonths(d: Dossier): number | null {
  const toMonths = (key: string) => {
    const m = key.match(/^(\d{4})(?:-(\d{2}))?/);
    return m ? Number(m[1]) * 12 + (m[2] ? Number(m[2]) - 1 : 0) : null;
  };
  const start = d.timeline.find((e) => e.phase === 'launch') ?? d.timeline[0];
  const end = [...d.timeline].reverse().find((e) => e.phase === 'shutdown');
  if (!start || !end) return null;
  const a = toMonths(start.sortKey);
  const b = toMonths(end.sortKey);
  return a !== null && b !== null && b >= a ? b - a : null;
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
