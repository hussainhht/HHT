import { useEffect, useRef, useState } from 'react';
import type { RagIndex } from '@/lib/algorithms/rag';

export interface BuildRequest {
  readonly id: number;
  readonly targetChars: number;
}

export interface BuildReply {
  readonly id: number;
  readonly index: RagIndex;
}

export interface RagIndexState {
  readonly index: RagIndex | null;
  readonly building: boolean;
  /** Where the current index was built. */
  readonly builtIn: 'worker' | 'main';
}

/** Wait for the slider to settle before rebuilding. */
const DEBOUNCE_MS = 120;

/** Only used when module workers are unavailable. */
async function buildOnMainThread(targetChars: number): Promise<RagIndex> {
  const [{ buildIndex }, { MERIDIAN_CORPUS }] = await Promise.all([
    import('@/lib/algorithms/rag'),
    import('@/lib/data/guidely/corpus'),
  ]);
  return buildIndex(MERIDIAN_CORPUS, { chunk: { targetChars } });
}

/**
 * The index for a chunk size. Builds run in a Web Worker; replies for superseded requests are
 * dropped, so the latest slider position always wins.
 */
export function useRagIndex(targetChars: number): RagIndexState {
  const [state, setState] = useState<RagIndexState>({ index: null, building: true, builtIn: 'worker' });
  const worker = useRef<Worker | null>(null);
  const workerBroken = useRef(false);
  const latest = useRef(0);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  useEffect(() => {
    latest.current += 1;
    const id = latest.current;
    setState((s) => ({ ...s, building: true }));

    const fallback = (): void => {
      workerBroken.current = true;
      worker.current?.terminate();
      worker.current = null;
      void buildOnMainThread(targetChars).then((index) => {
        if (latest.current === id) setState({ index, building: false, builtIn: 'main' });
      });
    };

    const timer = window.setTimeout(
      () => {
        if (workerBroken.current || typeof Worker === 'undefined') {
          fallback();
          return;
        }
        try {
          worker.current ??= new Worker(new URL('./index.worker.ts', import.meta.url), { type: 'module' });
        } catch {
          fallback();
          return;
        }
        worker.current.onmessage = (event: MessageEvent<BuildReply>) => {
          if (event.data.id !== latest.current) return;
          setState({ index: event.data.index, building: false, builtIn: 'worker' });
        };
        worker.current.onerror = (event) => {
          event.preventDefault();
          fallback();
        };
        const request: BuildRequest = { id, targetChars };
        worker.current.postMessage(request);
      },
      id === 1 ? 0 : DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [targetChars]);

  return state;
}
