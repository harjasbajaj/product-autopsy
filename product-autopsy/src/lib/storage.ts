/**
 * Case archive in localStorage (per browser). Keeps reports instantly
 * re-openable without spending API quota. Every access is guarded because
 * storage can be unavailable (private mode, embedded contexts).
 */
import { useCallback, useEffect, useState } from 'react';
import type { Dossier, Premortem } from '../../shared/types';

const KEYS = { cases: 'pa.cases.v1', premortems: 'pa.premortems.v1' } as const;
const LIMIT = 40;
const EVENT = 'pa-storage';

function read<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function write<T>(key: string, items: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, LIMIT)));
  } catch {
    // Quota exceeded: drop the oldest half and retry once.
    try {
      localStorage.setItem(key, JSON.stringify(items.slice(0, Math.floor(LIMIT / 2))));
    } catch {
      /* storage unavailable — archive simply won't persist */
    }
  }
  window.dispatchEvent(new Event(EVENT));
}

function upsert<T extends { id: string }>(key: string, item: T, sameAs: (a: T, b: T) => boolean) {
  const items = read<T>(key).filter((x) => x.id !== item.id && !sameAs(x, item));
  write(key, [item, ...items]);
}

export const saveCase = (d: Dossier) =>
  upsert<Dossier>(KEYS.cases, d, (a, b) => a.subject.name.toLowerCase() === b.subject.name.toLowerCase());
export const deleteCase = (id: string) => write(KEYS.cases, read<Dossier>(KEYS.cases).filter((d) => d.id !== id));
export const getCase = (id: string) => read<Dossier>(KEYS.cases).find((d) => d.id === id);

export const savePremortem = (p: Premortem) => upsert<Premortem>(KEYS.premortems, p, () => false);
export const deletePremortem = (id: string) => write(KEYS.premortems, read<Premortem>(KEYS.premortems).filter((p) => p.id !== id));

function useStored<T>(key: string) {
  const [items, setItems] = useState<T[]>(() => read<T>(key));
  const refresh = useCallback(() => setItems(read<T>(key)), [key]);
  useEffect(() => {
    window.addEventListener(EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [refresh]);
  return items;
}

export const useCases = () => useStored<Dossier>(KEYS.cases);
export const usePremortems = () => useStored<Premortem>(KEYS.premortems);
