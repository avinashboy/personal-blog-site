// Loads data for a screen: loading, ready, not found (404) or failed, with a way to try again.
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './api.ts';

export type Loaded<T> = { status: 'loading' } | { status: 'not-found' } | { status: 'error' } | { status: 'ready'; data: T };

/** Calls `load` again whenever `key` changes, and on reload(). */
export function useLoad<T>(load: () => Promise<T>, key: string): Loaded<T> & { reload: () => void } {
  const [attempt, setAttempt] = useState(0);
  const request = `${attempt}:${key}`;
  // Each result remembers which request it answers, so a new key or a retry shows loading until its own answer arrives.
  const [result, setResult] = useState<{ request: string; state: Loaded<T> } | null>(null);
  const state: Loaded<T> = result?.request === request ? result.state : { status: 'loading' };

  useEffect(() => {
    let live = true;
    const settle = (s: Loaded<T>) => live && setResult({ request, state: s });
    load()
      .then((data) => settle({ status: 'ready', data }))
      .catch((err) => settle({ status: err instanceof ApiError && err.status === 404 ? 'not-found' : 'error' }));
    return () => {
      live = false;
    };
    // `load` is a new function each render; `key` says when it asks for something different.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}
