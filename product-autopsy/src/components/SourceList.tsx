import { BookOpen, ExternalLink, Globe, MessagesSquare } from 'lucide-react';
import type { Source } from '../../shared/types';

const ICON = { wikipedia: BookOpen, web: Globe, hackernews: MessagesSquare } as const;

export function SourceList({ sources }: { sources: Source[] }) {
  if (!sources.length) return <p className="text-sm text-ash">No sources were retrieved.</p>;
  return (
    <ol className="grid md:grid-cols-2 gap-px bg-line border border-line">
      {sources.map((s) => {
        const Icon = ICON[s.kind];
        return (
          <li key={s.id} id={`src-${s.id}`} className="bg-obsidian p-4 transition-shadow scroll-mt-32">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-mono text-xs text-crimson">{s.id}</span>
              <Icon className="size-3.5 text-ash" />
              <span className="label">{s.publisher}</span>
              {s.meta?.date && <span className="label ml-auto">{String(s.meta.date)}</span>}
            </div>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="group inline-flex items-start gap-1.5 font-semibold text-sm hover:text-crimson transition-colors">
              <span className="line-clamp-2">{s.title}</span>
              <ExternalLink className="size-3.5 shrink-0 mt-0.5 opacity-60 group-hover:opacity-100" />
            </a>
            <p className="text-xs text-ash mt-1.5 leading-relaxed line-clamp-3">{s.snippet}</p>
            {(s.meta?.points !== undefined || s.kind === 'web') && (
              <div className="mt-2 font-mono text-[10.5px] text-ash/80">
                {s.meta?.points !== undefined && `${s.meta.points} points · ${s.meta.comments ?? 0} comments`}
                {s.kind === 'web' && 'Excerpt = Gemini-grounded summary of this page. Open the link to verify.'}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
