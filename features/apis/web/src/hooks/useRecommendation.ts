import { useCallback, useEffect, useRef, useState } from 'react';

import type { RecommendationRequest, RecommendationResponse } from '@vwp/shared';

import { ApiClientError, api } from '../lib/api';

export interface RecommendationState {
  data: RecommendationResponse | null;
  loading: boolean;
  error: ApiClientError | null;
  /** Rotates while loading so the wait explains itself. */
  progressLabel: string;
  run: (request: RecommendationRequest) => Promise<void>;
  reset: () => void;
}

/**
 * A recommendation can take several seconds when a model is in the loop.
 * A spinner alone makes that feel broken, so the label walks through the
 * actual pipeline stages - the user learns what the product does while they
 * wait, which is worth more than a progress bar that is lying about progress.
 */
const STAGES = [
  'Reading the idea…',
  'Extracting the features you will need to build…',
  'Matching features against the API catalogue…',
  'Ranking candidates on cost, docs and reliability…',
  'Writing the explanations…',
];

export function useRecommendation(): RecommendationState {
  const [data, setData] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [progressLabel, setProgressLabel] = useState(STAGES[0]!);

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);
  /* Which run is the current one. Two things depend on knowing: a superseded
     run must not paint its result over a newer one, and — the bug this fixes —
     a run that was aborted by nothing newer has to release the loading flag,
     or the page waits forever on a request that will never land. */
  const runIdRef = useRef(0);

  // Abort any request still in flight when the component goes away, otherwise
  // a slow response resolves into an unmounted tree.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (timerRef.current) window.clearInterval(timerRef.current);
    },
    [],
  );

  const run = useCallback(async (request: RecommendationRequest) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const myRun = ++runIdRef.current;

    setLoading(true);
    setError(null);

    let stage = 0;
    setProgressLabel(STAGES[0]!);
    // The interval is a local, not a shared ref. When it was shared, a run
    // that had already been superseded cleared the *newer* run's interval on
    // its way out, and the label froze on "Reading the idea…" for the rest of
    // the wait.
    const timer = window.setInterval(() => {
      stage = Math.min(stage + 1, STAGES.length - 1);
      setProgressLabel(STAGES[stage]!);
    }, 1400);
    timerRef.current = timer;

    const current = () => myRun === runIdRef.current;

    try {
      const result = await api.recommend(request, controller.signal);
      if (current()) setData(result);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') return;
      if (!current()) return;
      setError(
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError(0, 'unknown', 'Something went wrong. Please try again.'),
      );
    } finally {
      window.clearInterval(timer);
      if (timerRef.current === timer) timerRef.current = null;
      // Only the newest run owns the flag. A run replaced by a newer one must
      // not clear it — the newer one is still working. A run aborted with
      // nothing newer behind it (React 18 StrictMode mounts, runs the effect,
      // unmounts and remounts; the unmount cleanup aborts) MUST clear it,
      // because otherwise the spinner runs until the tab is closed.
      if (current()) setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setData(null);
    setError(null);
    setLoading(false);
  }, []);

  return { data, loading, error, progressLabel, run, reset };
}
