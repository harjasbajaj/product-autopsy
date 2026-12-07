import type { ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export function Section({ id, index, title, kicker, children, aside }: { id: string; index: string; title: string; kicker?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 animate-rise">
      <div className="flex items-end justify-between gap-4 border-b border-line pb-3 mb-6">
        <div className="flex items-baseline gap-4">
          <span className="font-mono text-xs text-crimson">{index}</span>
          <div>
            {kicker && <div className="label mb-1">{kicker}</div>}
            <h2 className="font-display text-3xl md:text-4xl leading-none">{title}</h2>
          </div>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function SeverityMeter({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <div className="flex gap-1" role="meter" aria-valuemin={1} aria-valuemax={max} aria-valuenow={value} aria-label={`Severity ${value} of ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={`h-3 w-2 ${i < value ? 'bg-crimson' : 'bg-line'}`} />
      ))}
    </div>
  );
}

export function Stat({ label, value, sub, tone = 'bone' }: { label: string; value: ReactNode; sub?: string; tone?: 'bone' | 'crimson' | 'amber' }) {
  const color = tone === 'crimson' ? 'text-crimson' : tone === 'amber' ? 'text-amber' : 'text-bone';
  return (
    <div className="border-l border-line pl-4">
      <div className="label">{label}</div>
      <div className={`font-mono text-2xl font-medium mt-1 ${color}`}>{value}</div>
      {sub && <div className="text-xs text-ash mt-0.5">{sub}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="panel border-crimson/60 p-4 flex items-start gap-3">
      <AlertTriangle className="size-5 text-crimson shrink-0 mt-0.5" />
      <div className="flex-1 text-sm">
        <div className="font-semibold mb-0.5">Analysis interrupted</div>
        <div className="text-ash">{message}</div>
      </div>
      {onRetry && (
        <button className="btn h-8 text-xs" onClick={onRetry}>
          <RotateCcw className="size-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-line p-10 text-center">
      <div className="mx-auto mb-3 flex justify-center text-ash">{icon}</div>
      <div className="font-display text-2xl mb-2">{title}</div>
      <div className="text-sm text-ash max-w-md mx-auto">{children}</div>
    </div>
  );
}

export function DisclaimerBar({ children }: { children: ReactNode }) {
  return <div className="border-l-2 border-amber bg-amber/5 px-4 py-2.5 text-sm text-bone/85">{children}</div>;
}
