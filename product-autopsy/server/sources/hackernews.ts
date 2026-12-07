/**
 * Hacker News retrieval via the public Algolia HN Search API (free, no key).
 * Real community discussion is the evidence base for the customer-sentiment
 * section — we never generate reviews or quotes.
 */
const API = 'https://hn.algolia.com/api/v1/search';

export interface HnItem {
  id: string;
  kind: 'story' | 'comment';
  title: string;
  url: string;
  text: string;
  points?: number;
  comments?: number;
  date: string;
}

const stripHtml = (html: string) =>
  html
    .replace(/<p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#x2F;/g, '/')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

async function hnSearch(params: Record<string, string>): Promise<any[]> {
  const res = await fetch(`${API}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HN HTTP ${res.status}`);
  const data = await res.json();
  return data?.hits ?? [];
}

export async function findHackerNews(query: string, maxStories = 4, maxComments = 8): Promise<HnItem[]> {
  const term = query.toLowerCase();
  const [stories, comments] = await Promise.all([
    hnSearch({ query, tags: 'story', hitsPerPage: '20' }).catch(() => []),
    hnSearch({ query, tags: 'comment', hitsPerPage: '30' }).catch(() => []),
  ]);

  const storyItems: HnItem[] = stories
    .filter((h) => typeof h.title === 'string' && h.title.toLowerCase().includes(term.split(' ')[0]))
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))
    .slice(0, maxStories)
    .map((h) => ({
      id: String(h.objectID),
      kind: 'story' as const,
      title: h.title,
      url: `https://news.ycombinator.com/item?id=${h.objectID}`,
      text: `Hacker News story "${h.title}" — ${h.points ?? 0} points, ${h.num_comments ?? 0} comments, posted ${String(h.created_at).slice(0, 10)}.${h.url ? ` Links to ${h.url}.` : ''}`,
      points: h.points ?? 0,
      comments: h.num_comments ?? 0,
      date: String(h.created_at).slice(0, 10),
    }));

  const commentItems: HnItem[] = comments
    .map((h) => ({ h, text: stripHtml(String(h.comment_text ?? '')) }))
    .filter(({ text }) => text.length > 80 && text.toLowerCase().includes(term.split(' ')[0]))
    .slice(0, maxComments)
    .map(({ h, text }) => ({
      id: String(h.objectID),
      kind: 'comment' as const,
      title: `Comment on “${h.story_title ?? 'discussion'}”`,
      url: `https://news.ycombinator.com/item?id=${h.objectID}`,
      text: text.slice(0, 700),
      date: String(h.created_at).slice(0, 10),
    }));

  return [...storyItems, ...commentItems];
}
