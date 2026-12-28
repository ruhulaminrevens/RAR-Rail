import { useCallback, useEffect, useState } from 'react';

/**
 * Hides the app on this device until the account password is typed. It keeps other people who pick the phone up
 * from looking; it is not encryption. Remembered in localStorage, so a reload or a second window stays locked.
 */
export const LOCK_CHOICES = [0, 5, 15, 30, 60] as const;

const MINUTES_KEY = 'rar-rail-lock-minutes';
const LOCKED_KEY = 'rar-rail-locked';
const USED_KEY = 'rar-rail-last-used';
const SAVE_EVERY_MS = 10_000;

function read(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

function write(key: string, value: number): void {
  try {
    if (value) localStorage.setItem(key, String(value));
    else localStorage.removeItem(key);
  } catch {
    // Without storage the lock lasts until a reload
  }
}

function idleTooLong(): boolean {
  const minutes = read(MINUTES_KEY);
  const used = read(USED_KEY);
  return minutes > 0 && used > 0 && Date.now() - used >= minutes * 60_000;
}

export interface Lock {
  locked: boolean;
  /** 0 is off. */
  minutes: number;
  setMinutes: (minutes: number) => void;
  lock: () => void;
  open: () => void;
}

/** `active` is false while nobody is signed in, when there is nothing to hide. */
export function useLock(active: boolean): Lock {
  const [locked, setLocked] = useState(() => read(LOCKED_KEY) === 1 || idleTooLong());
  const [minutes, setMinutesState] = useState(() => read(MINUTES_KEY));

  const lock = useCallback(() => {
    write(LOCKED_KEY, 1);
    setLocked(true);
  }, []);

  const open = useCallback(() => {
    write(USED_KEY, Date.now());
    write(LOCKED_KEY, 0);
    setLocked(false);
  }, []);

  const setMinutes = useCallback((next: number) => {
    write(MINUTES_KEY, next);
    write(USED_KEY, Date.now());
    setMinutesState(next);
  }, []);

  useEffect(() => {
    if (!active || locked || !minutes) return;
    let saved = 0;
    // Looks before it counts the touch: a phone that slept past the time must not be opened by that first tap
    const used = () => {
      if (idleTooLong()) lock();
      else if (Date.now() - saved > SAVE_EVERY_MS) {
        saved = Date.now();
        write(USED_KEY, saved);
      }
    };
    const look = () => {
      if (idleTooLong()) lock();
    };
    used();
    const timer = window.setInterval(look, 5_000);
    document.addEventListener('visibilitychange', look);
    const inputs = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    for (const type of inputs) window.addEventListener(type, used, { capture: true, passive: true });
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
      for (const type of inputs) window.removeEventListener(type, used, { capture: true });
    };
  }, [active, locked, minutes, lock]);

  // Other windows of the app on this device lock and open together
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCKED_KEY) setLocked(e.newValue === '1');
      if (e.key === MINUTES_KEY) setMinutesState(Number(e.newValue) || 0);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return { locked, minutes, setMinutes, lock, open };
}
