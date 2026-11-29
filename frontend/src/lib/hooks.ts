import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { errorText } from './api';

/** Loads data when the screen opens or when `deps` change. */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList = []) {
  const [state, set] = useState<{ data: T | null; error: string; loading: boolean }>({ data: null, error: '', loading: true });
  const alive = useRef(true);
  const run = useCallback(() => {
    set((s) => ({ ...s, loading: true, error: '' }));
    fn().then(
      (data) => alive.current && set({ data, error: '', loading: false }),
      (e) => alive.current && set({ data: null, error: errorText(e), loading: false }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { alive.current = true; run(); return () => { alive.current = false; }; }, [run]);
  return { ...state, reload: run, setData: (data: T) => set((s) => ({ ...s, data })) };
}

export function useTitle(t: string) { useEffect(() => { document.title = `${t} · حكاية باسمك`; }, [t]); }
