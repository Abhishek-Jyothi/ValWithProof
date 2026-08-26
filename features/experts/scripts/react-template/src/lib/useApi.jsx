import { createContext, useContext, useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);

/* One provider holds the whole server state. Mutations call the API and then
   `reload()` — the server stays authoritative and there is no client cache to
   drift out of sync. */
export function AppStateProvider({ children }) {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      setState(await api.state());
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return <Ctx.Provider value={{ state, loading, error, reload }}>{children}</Ctx.Provider>;
}

export function useAppState() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppState must be used inside <AppStateProvider>');
  return ctx;
}

/* Run an async action with busy + error tracking, then refresh app state. */
export function useAction() {
  const { reload } = useAppState();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn, onDone) => {
    setBusy(true);
    try {
      const out = await fn();
      await reload();
      onDone?.(out);
      return out;
    } finally {
      setBusy(false);
    }
  }, [reload]);
  return { busy, run };
}
