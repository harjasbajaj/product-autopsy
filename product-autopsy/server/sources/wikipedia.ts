/** Wikipedia retrieval via the public MediaWiki Action API (free, no key). */
import { getConfig } from '../config.js';

const API = 'https://en.wikipedia.org/w/api.php';

export interface WikiDoc {
  title: string;
  url: string;
  text: string;
}

async function wikiFetch(params: Record<string, string>): Promise<any> {
  const qs = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params });
  const res = await fetch(`${API}?${qs}`, {
    headers: { 'User-Agent': getConfig().userAgent, Accept: 'application/json' },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
  return res.json();
}

export async function searchWikipedia(query: string, limit = 5): Promise<string[]> {
  const data = await wikiFetch({ action: 'query', list: 'search', srsearch: query, srlimit: String(limit) });
  return (data?.query?.search ?? []).map((r: { title: string }) => r.title);
}

/** Full plain-text extract of one article (follows redirects). */
export async function getWikipediaArticle(title: string, maxChars = 14_000): Promise<WikiDoc | null> {
  const data = await wikiFetch({
    action: 'query',
    prop: 'extracts|info',
    explaintext: '1',
    exsectionformat: 'plain',
    inprop: 'url',
    redirects: '1',
    titles: title,
  });
  const page = data?.query?.pages?.[0];
  if (!page || page.missing || !page.extract) return null;
  const text = String(page.extract)
    .replace(/\n{3,}/g, '\n\n')
    // Drop trailing reference-style sections that add noise.
    .split(/\n(?:See also|References|External links|Further reading|Notes)\n/)[0]
    .trim();
  return { title: page.title, url: page.fullurl ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title)}`, text: text.slice(0, maxChars) };
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1);

/**
 * Find the most relevant articles for a product query: the top hit plus at most
 * one more that shares a meaningful word with the query.
 */
export async function findWikipediaDocs(query: string, maxDocs = 2): Promise<WikiDoc[]> {
  const titles = await searchWikipedia(query, 6);
  if (titles.length === 0) return [];
  const q = new Set(words(query));
  const relevant = titles.filter((t) => words(t).some((w) => q.has(w)));
  const picked = (relevant.length ? relevant : titles.slice(0, 1)).slice(0, maxDocs);
  const docs = await Promise.all(picked.map((t, i) => getWikipediaArticle(t, i === 0 ? 14_000 : 6_000).catch(() => null)));
  return docs.filter((d): d is WikiDoc => d !== null);
}

/** Does an article with (approximately) this exact title exist? Used to verify AI-proposed analogues. */
export async function verifyWikipediaTitle(name: string): Promise<WikiDoc | null> {
  const titles = await searchWikipedia(name, 3);
  const target = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const match = titles.find((t) => {
    const norm = t.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
    return norm === target || norm.startsWith(target) || target.startsWith(norm);
  });
  if (!match) return null;
  return getWikipediaArticle(match, 5_000);
}
