import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

/** The time, renewed twice a minute or as often as asked. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}

/** Loads something from the server and again every `everyMs` while the app is on screen. The last answer stays when one fails. */
export function usePolled<V>(load: (() => Promise<V>) | null, key: string, everyMs: number): { data: V | null; reload: () => void; set: (data: V) => void } {
  const [held, setHeld] = useState<{ key: string; data: V } | null>(null);
  const loader = useRef(load);
  loader.current = load;
  const active = load !== null;

  const reload = useCallback(() => {
    loader
      .current?.()
      .then((data) => setHeld({ key, data }))
      .catch(() => {});
  }, [key]);
  const set = useCallback((data: V) => setHeld({ key, data }), [key]);

  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      if (!document.hidden) reload();
    };
    refresh();
    const timer = window.setInterval(refresh, everyMs);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [active, reload, everyMs]);

  // An answer about another train is never shown as this one's
  return { data: held?.key === key ? held.data : null, reload, set };
}

const WIDE = '(min-width: 960px)';

/** True on a screen wide enough for two columns, the same limit as in index.css. */
export function useWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener('change', changed);
      return () => query.removeEventListener('change', changed);
    },
    () => window.matchMedia(WIDE).matches,
  );
}
