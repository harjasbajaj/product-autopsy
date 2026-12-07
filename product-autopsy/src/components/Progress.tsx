/** Terminal-style live log of pipeline stages streamed from the server. */
import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';

export interface StageLine {
  stage: string;
  detail?: string;
  at: number;
}

export function Progress({ title, lines, onCancel }: { title: string; lines: StageLine[]; onCancel?: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const start = lines[0]?.at ?? now;
  const elapsed = ((now - start) / 1000).toFixed(1);

  return (
    <div className="relative panel overflow-hidden animate-rise" aria-live="polite">
      <div className="scanline" />
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Loader2 className="size-4 text-crimson animate-spin" />
          <span className="label text-bone">{title}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-ash">T+{elapsed}s</span>
          {onCancel && (
            <button className="btn-ghost btn h-7 px-2 text-xs" onClick={onCancel} aria-label="Cancel analysis">
              <X className="size-3.5" /> Cancel
            </button>
          )}
        </div>
      </div>
      <ol className="p-4 font-mono text-[12.5px] space-y-1.5 min-h-40">
        {lines.map((l, i) => {
          const done = i < lines.length - 1;
          return (
            <li key={i} className="flex gap-3 animate-rise">
              <span className="text-ash w-14 shrink-0">{((l.at - start) / 1000).toFixed(1)}s</span>
              <span className={done ? 'text-ash' : 'text-bone'}>
                {done ? '✓' : '›'} {l.stage}
                {l.detail && <span className="text-ash"> — {l.detail}</span>}
                {!done && <span className="ml-1 inline-block w-2 h-3.5 bg-crimson align-middle animate-blink" />}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="border-t border-line px-4 py-2 text-xs text-ash">
        Live retrieval + structured analysis typically takes 20–60 seconds. Results are saved to your case archive.
      </div>
    </div>
  );
}
