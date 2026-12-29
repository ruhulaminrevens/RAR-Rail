import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/** The time slider reaches this far to both sides of the present. */
export const REACH_MS = 12 * 60 * 60_000;
/** While it plays, one second shows ten minutes. */
const PLAY_RATE = 600;
const INTRO_MS = 2600;
const INTRO_FROM_MS = 45 * 60_000;

export type ClockMode = 'now' | 'intro' | 'play' | 'held';

export interface MapClock {
  mode: ClockMode;
  /** The shown time, renewed often enough for text. */
  shown: number;
  /** The exact shown time, for every picture of the moving map. */
  read: () => number;
  play: () => void;
  pause: () => void;
  seek: (at: number) => void;
  toNow: () => void;
}

/** The time the map shows: the present, or another time of the day chosen or played by hand. */
export function useMapClock(): MapClock {
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [mode, setMode] = useState<ClockMode>(still ? 'now' : 'intro');
  const [shown, setShown] = useState(Date.now);
  const from = useRef({ mode, at: Date.now(), started: performance.now() });

  const read = useCallback(() => {
    const { mode: how, at, started } = from.current;
    const passed = performance.now() - started;
    if (how === 'held') return at;
    if (how === 'play') return at + passed * PLAY_RATE;
    if (how === 'intro' && passed < INTRO_MS) return Date.now() - INTRO_FROM_MS * (1 - passed / INTRO_MS) ** 2;
    return Date.now();
  }, []);

  const change = useCallback((how: ClockMode, at = Date.now()) => {
    from.current = { mode: how, at, started: performance.now() };
    setMode(how);
    setShown(how === 'now' ? Date.now() : at);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(
      () => {
        const at = read();
        if (mode === 'intro' && performance.now() - from.current.started >= INTRO_MS) change('now');
        else if (mode === 'play' && at >= Date.now() + REACH_MS) change('held', Date.now() + REACH_MS);
        else setShown(at);
      },
      mode === 'now' ? 1000 : 125,
    );
    return () => window.clearInterval(timer);
  }, [mode, read, change]);

  return {
    mode,
    shown,
    read,
    play: useCallback(() => {
      const at = read();
      change('play', at >= Date.now() + REACH_MS - 60_000 ? Date.now() - REACH_MS : at);
    }, [read, change]),
    pause: useCallback(() => change('held', read()), [read, change]),
    seek: useCallback((at: number) => change('held', at), [change]),
    toNow: useCallback(() => change('now'), [change]),
  };
}
