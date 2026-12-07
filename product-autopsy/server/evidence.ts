/**
 * Evidence retrieval: turns real, retrievable documents into a numbered
 * evidence pack (S1…Sn). The model may only cite these IDs, and the verifier
 * checks claims against exactly this text.
 */
import type { Source } from '../shared/types.js';
import { generateGrounded } from './gemini.js';
import { findWikipediaDocs, type WikiDoc } from './sources/wikipedia.js';
import { findHackerNews } from './sources/hackernews.js';

export interface EvidencePack {
  sources: Source[];
  /** Full text the model saw for each source id — used for verification. */
  texts: Record<string, string>;
  notes: string[];
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
};

export class EvidenceBuilder {
  private pack: EvidencePack = { sources: [], texts: {}, notes: [] };
  private seenUrls = new Set<string>();

  add(src: Omit<Source, 'id' | 'retrievedAt' | 'snippet'>, fullText: string): string | null {
    if (!fullText.trim() || this.seenUrls.has(src.url)) return null;
    this.seenUrls.add(src.url);
    const id = `S${this.pack.sources.length + 1}`;
    this.pack.sources.push({
      ...src,
      id,
      retrievedAt: new Date().toISOString(),
      snippet: fullText.replace(/\s+/g, ' ').slice(0, 280),
    });
    this.pack.texts[id] = fullText;
    return id;
  }

  addWiki(doc: WikiDoc) {
    return this.add({ kind: 'wikipedia', title: doc.title, url: doc.url, publisher: 'Wikipedia' }, doc.text);
  }

  note(n: string) {
    this.pack.notes.push(n);
  }

  build(): EvidencePack {
    return this.pack;
  }
}

/** Add Google-Search-grounded web sources. Each chunk's evidence text = the grounded segments it supports. */
export async function addGroundedSources(builder: EvidenceBuilder, prompt: string) {
  const { result, note } = await generateGrounded(prompt);
  if (note) builder.note(note);
  if (!result) return;
  const segmentsByChunk = new Map<number, string[]>();
  for (const s of result.supports) {
    for (const idx of s.groundingChunkIndices ?? []) {
      if (!s.segment?.text) continue;
      const list = segmentsByChunk.get(idx) ?? [];
      list.push(s.segment.text);
      segmentsByChunk.set(idx, list);
    }
  }
  result.chunks.forEach((chunk, idx) => {
    const uri = chunk.web?.uri;
    const segments = segmentsByChunk.get(idx);
    if (!uri || !segments?.length) return; // only keep sources that actually support some text
    const title = chunk.web?.title || hostOf(uri);
    builder.add(
      {
        kind: 'web',
        title,
        url: uri,
        publisher: title.includes('.') ? title : hostOf(uri),
        meta: { method: 'Google Search grounding' },
      },
      segments.join(' '),
    );
  });
}

/** Evidence for a product post-mortem. */
export async function gatherProductEvidence(query: string, onStage: (s: string, d?: string) => void): Promise<EvidencePack> {
  const b = new EvidenceBuilder();

  onStage('Retrieving encyclopaedic record', 'Wikipedia');
  const wiki = await findWikipediaDocs(query).catch(() => []);
  wiki.forEach((d) => b.addWiki(d));
  if (!wiki.length) b.note('No matching Wikipedia article was found.');

  onStage('Searching the live web', 'Google Search grounding');
  await addGroundedSources(
    b,
    `Research the product, service or startup "${query}". Using reliable sources (news, company announcements, analyses), report with exact dates and figures: what it was, who made it, launch date, pricing, target customers, competitors, funding or investment, user adoption, public and critical reception, the reasons it struggled, and when and why it was discontinued, shut down or pivoted. Be factual and specific; do not speculate.`,
  );

  onStage('Collecting community discussion', 'Hacker News');
  const hn = await findHackerNews(query).catch(() => []);
  for (const item of hn) {
    b.add(
      {
        kind: 'hackernews',
        title: item.title,
        url: item.url,
        publisher: 'Hacker News',
        meta: {
          type: item.kind,
          date: item.date,
          ...(item.points !== undefined ? { points: item.points } : {}),
          ...(item.comments !== undefined ? { comments: item.comments } : {}),
        },
      },
      item.text,
    );
  }
  if (!hn.length) b.note('No relevant Hacker News discussion was found.');

  return b.build();
}

/**
 * Render the evidence pack as numbered context for the model.
 * Returns the exact text shown per source so the verifier checks against what the model saw.
 */
export function evidenceForPrompt(pack: EvidencePack, maxTotal = 45_000): { prompt: string; seen: Record<string, string> } {
  let used = 0;
  const blocks: string[] = [];
  const seen: Record<string, string> = {};
  for (const s of pack.sources) {
    const text = pack.texts[s.id] ?? '';
    const budget = Math.max(0, Math.min(text.length, maxTotal - used));
    if (budget < 80) continue;
    used += budget;
    seen[s.id] = text.slice(0, budget);
    const label = s.kind === 'hackernews' ? `Hacker News ${s.meta?.type ?? ''}` : s.publisher;
    blocks.push(`[${s.id}] ${label} — ${s.title}\n${seen[s.id]}`);
  }
  return { prompt: blocks.join('\n\n---\n\n'), seen };
}
