/** Interactive lifecycle timeline: phase strip + selectable event track + detail card. */
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LifecyclePhase, TimelineEvent } from '../../shared/types';
import { ClaimText } from './Claim';

const PHASE_COLOR: Record<LifecyclePhase, string> = {
  concept: 'bg-ash',
  launch: 'bg-bone',
  growth: 'bg-bone/70',
  decline: 'bg-amber',
  shutdown: 'bg-crimson',
  aftermath: 'bg-ash/50',
};
const PHASE_TEXT: Record<LifecyclePhase, string> = {
  concept: 'text-ash',
  launch: 'text-bone',
  growth: 'text-bone',
  decline: 'text-amber',
  shutdown: 'text-crimson',
  aftermath: 'text-ash',
};
const ORDER: LifecyclePhase[] = ['concept', 'launch', 'growth', 'decline', 'shutdown', 'aftermath'];

export function Timeline({ events }: { events: TimelineEvent[] }) {
  const [active, setActive] = useState(() => Math.max(0, events.findIndex((e) => e.phase === 'shutdown')));
  if (!events.length) return <p className="text-sm text-ash">The sources did not provide enough dated events to build a timeline.</p>;
  const ev = events[Math.min(active, events.length - 1)];
  const phaseCounts = ORDER.map((p) => ({ p, n: events.filter((e) => e.phase === p).length })).filter((x) => x.n);

  return (
    <div>
      {/* Phase strip */}
      <div className="flex h-1.5 w-full mb-2" aria-hidden>
        {phaseCounts.map(({ p, n }) => (
          <div key={p} className={PHASE_COLOR[p]} style={{ flexGrow: n }} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mb-6">
        {phaseCounts.map(({ p }) => (
          <span key={p} className="label flex items-center gap-1.5">
            <span className={`size-2 ${PHASE_COLOR[p]}`} /> {p}
          </span>
        ))}
      </div>

      {/* Event track */}
      <div className="relative overflow-x-auto pb-2" role="tablist" aria-label="Lifecycle events">
        <div className="absolute left-0 right-0 top-[27px] h-px bg-line" />
        <div className="flex min-w-max">
          {events.map((e, i) => (
            <button
              key={i}
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={`group relative w-36 shrink-0 text-left px-2 pt-1 pb-3 transition-colors ${i === active ? '' : 'opacity-70 hover:opacity-100'}`}
            >
              <div className={`font-mono text-[11px] mb-2 ${i === active ? 'text-bone' : 'text-ash'}`}>{e.date}</div>
              <span className={`block size-3 rotate-45 ${PHASE_COLOR[e.phase]} ${i === active ? 'ring-2 ring-offset-2 ring-offset-obsidian ring-crimson' : ''} transition-all`} />
              <div className={`mt-3 text-sm font-semibold leading-snug line-clamp-2 ${i === active ? 'text-bone' : 'text-bone/80'}`}>{e.title}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Detail */}
      <div className="panel p-5 mt-3 grid md:grid-cols-[180px_1fr_auto] gap-4 items-start" role="tabpanel">
        <div>
          <div className="label">Event {String(active + 1).padStart(2, '0')} / {String(events.length).padStart(2, '0')}</div>
          <div className="font-mono text-lg mt-1">{ev.date}</div>
          <div className={`label mt-1 ${PHASE_TEXT[ev.phase]}`}>{ev.phase}</div>
        </div>
        <div>
          <div className="font-display text-2xl mb-2">{ev.title}</div>
          <ClaimText claim={ev.claim} className="text-sm text-bone/90" />
        </div>
        <div className="flex gap-1">
          <button className="btn h-8 w-8 px-0" onClick={() => setActive((a) => Math.max(0, a - 1))} disabled={active === 0} aria-label="Previous event">
            <ChevronLeft className="size-4" />
          </button>
          <button className="btn h-8 w-8 px-0" onClick={() => setActive((a) => Math.min(events.length - 1, a + 1))} disabled={active >= events.length - 1} aria-label="Next event">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
