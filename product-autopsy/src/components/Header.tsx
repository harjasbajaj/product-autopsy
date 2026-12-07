import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { getHealth, type Health } from '../lib/api';
import type { Route } from '../lib/router';
import { useCases } from '../lib/storage';
import { FAILURE_PATTERNS } from '../../shared/taxonomy';

const NAV = [
  { href: '#/', label: 'Investigate', match: ['home', 'case'] },
  { href: '#/compare', label: 'Compare', match: ['compare'] },
  { href: '#/premortem', label: 'Pre-Mortem', match: ['premortem'] },
  { href: '#/dna', label: 'Failure DNA', match: ['dna'] },
  { href: '#/method', label: 'Method', match: ['method'] },
];

export function useHealth() {
  const [health, setHealth] = useState<Health | null | 'error'>(null);
  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth('error'));
  }, []);
  return health;
}

export function Header({ route, health }: { route: Route; health: Health | null | 'error' }) {
  const [open, setOpen] = useState(false);
  const cases = useCases();
  const status =
    health === null
      ? { dot: 'bg-ash', text: 'CONNECTING' }
      : health === 'error'
        ? { dot: 'bg-crimson', text: 'API OFFLINE' }
        : health.configured
          ? { dot: 'bg-bone animate-pulse', text: `LIVE · ${health.model}` }
          : { dot: 'bg-amber', text: 'API KEY MISSING' };

  const ticker = [
    `CASE ARCHIVE ${String(cases.length).padStart(3, '0')}`,
    ...cases.slice(0, 8).map((c) => `${c.subject.name.toUpperCase()} — ${c.verdict.headline.toUpperCase()}`),
    ...FAILURE_PATTERNS.map((p) => `${p.code} ${p.name.toUpperCase()}`),
  ];

  return (
    <header className="sticky top-0 z-40 bg-obsidian/90 backdrop-blur border-b border-line no-print">
      <div className="mx-auto max-w-7xl px-4 md:px-8 h-14 flex items-center gap-6">
        <a href="#/" className="flex items-center gap-2.5 shrink-0" aria-label="Product Autopsy home">
          <svg viewBox="0 0 32 32" className="size-6" aria-hidden>
            <path d="M3 16h7l2.5-7 5 14 2.5-7h9" fill="none" stroke="#E63946" strokeWidth="2.6" strokeLinecap="square" />
          </svg>
          <span className="font-sans font-extrabold tracking-[0.2em] text-[13px]">
            PRODUCT<span className="text-crimson">·</span>AUTOPSY
          </span>
        </a>
        <nav className="hidden md:flex items-center gap-1 ml-4" aria-label="Main">
          {NAV.map((n) => {
            const active = n.match.includes(route.name);
            return (
              <a key={n.href} href={n.href} className={`px-3 h-14 flex items-center text-[13px] font-medium border-b-2 transition-colors ${active ? 'border-crimson text-bone' : 'border-transparent text-ash hover:text-bone'}`} aria-current={active ? 'page' : undefined}>
                {n.label}
              </a>
            );
          })}
        </nav>
        <div className="ml-auto hidden sm:flex items-center gap-2 font-mono text-[10.5px] text-ash" title="Server status">
          <span className={`size-1.5 rounded-full ${status.dot}`} />
          {status.text}
        </div>
        <button className="md:hidden btn-ghost btn px-2 ml-auto sm:ml-0" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <nav className="md:hidden border-t border-line px-4 py-2 flex flex-col" aria-label="Mobile">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)} className={`py-2.5 text-sm ${n.match.includes(route.name) ? 'text-crimson' : 'text-bone'}`}>
              {n.label}
            </a>
          ))}
        </nav>
      )}
      <div className="border-t border-line overflow-hidden h-7 flex items-center" aria-hidden>
        <div className="flex animate-ticker whitespace-nowrap font-mono text-[10.5px] tracking-[0.14em] text-ash">
          {[...ticker, ...ticker].map((t, i) => (
            <span key={i} className="px-6">
              <span className="text-crimson mr-2">▪</span>
              {t}
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}

export function ConfigBanner({ health }: { health: Health | null | 'error' }) {
  if (health === null || (health !== 'error' && health.configured)) return null;
  return (
    <div className="border-b border-amber/40 bg-amber/10 text-sm no-print">
      <div className="mx-auto max-w-7xl px-4 md:px-8 py-2.5 text-bone/90">
        {health === 'error'
          ? 'The analysis API is not reachable. If you opened the built files directly, run `npm run dev` or deploy to Vercel (see README).'
          : 'The server has no GEMINI_API_KEY yet, so new analyses are disabled. Add a free key from Google AI Studio to .env.local (local) or to your Vercel project settings — see README. Saved cases still open.'}
      </div>
    </div>
  );
}
