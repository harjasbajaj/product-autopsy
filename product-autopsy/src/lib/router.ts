/** Tiny hash router — zero dependencies, works on any static host with no rewrites. */
import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'case'; id: string }
  | { name: 'compare'; a?: string; b?: string }
  | { name: 'premortem'; id?: string }
  | { name: 'dna'; pattern?: string }
  | { name: 'method' };

export function parseHash(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const params = new URLSearchParams(query);
  switch (parts[0]) {
    case 'case':
      return parts[1] ? { name: 'case', id: parts[1] } : { name: 'home' };
    case 'compare':
      return { name: 'compare', a: params.get('a') ?? undefined, b: params.get('b') ?? undefined };
    case 'premortem':
      return { name: 'premortem', id: parts[1] };
    case 'dna':
      return { name: 'dna', pattern: parts[1] };
    case 'method':
      return { name: 'method' };
    default:
      return { name: 'home' };
  }
}

export function navigate(path: string) {
  window.location.hash = path.startsWith('#') ? path : `#${path}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
