/** Hook that runs a streaming analysis and tracks its live stage log, errors and cancellation. */
import { useCallback, useRef, useState } from 'react';
import type { StageLine } from '../components/Progress';

export function useRunner<TArgs, TResult>(fn: (args: TArgs, onStage: (s: string, d?: string) => void, signal: AbortSignal) => Promise<TResult>) {
  const [lines, setLines] = useState<StageLine[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const lastArgs = useRef<TArgs | null>(null);

  const run = useCallback(
    async (args: TArgs): Promise<TResult | null> => {
      controller.current?.abort();
      const ctrl = new AbortController();
      controller.current = ctrl;
      lastArgs.current = args;
      setError(null);
      setRunning(true);
      setLines([{ stage: 'Opening case file', at: Date.now() }]);
      try {
        return await fn(args, (stage, detail) => setLines((l) => [...l, { stage, detail, at: Date.now() }]), ctrl.signal);
      } catch (err) {
        if (ctrl.signal.aborted) return null;
        setError(err instanceof Error ? err.message : 'Unexpected error');
        return null;
      } finally {
        if (controller.current === ctrl) setRunning(false);
      }
    },
    [fn],
  );

  const cancel = useCallback(() => {
    controller.current?.abort();
    setRunning(false);
    setLines([]);
  }, []);

  const retry = useCallback(() => (lastArgs.current !== null ? run(lastArgs.current) : Promise.resolve(null)), [run]);

  return { run, cancel, retry, lines, running, error, clearError: () => setError(null) };
}
