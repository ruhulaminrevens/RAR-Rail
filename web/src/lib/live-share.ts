import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translate } from '../i18n';
import { api, ApiError } from './api';
import { errorText } from './format';

const SEND_EVERY_MS = 45_000;
/** A worse position than this says too little about where the train is. */
const MAX_ACCURACY_M = 1500;
const WRONG_PLACES_BEFORE_STOP = 3;
const SESSION_KEY = 'rar-rail-sharing-train';

export interface LiveShare {
  /** The train this phone is sending its location for. */
  train: string | null;
  /** False until the server has taken the first position. */
  sending: boolean;
  /** Where the server placed the train last. */
  km: number | null;
  start: (train: string) => void;
  stop: () => void;
}

const locate = (): Promise<GeolocationPosition> =>
  new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, maximumAge: 15_000, timeout: 30_000 }),
  );

function remember(train: string | null): void {
  try {
    if (train) sessionStorage.setItem(SESSION_KEY, train);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Without storage, sharing just does not go on after a reload
  }
}

function remembered(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

/** Sends this phone's location for one train while the app is open. Nothing is sent before `start`. */
export function useLiveShare(online: boolean, T: Translate, say: (text: string) => void): LiveShare {
  const [train, setTrain] = useState<string | null>(remembered);
  const [sending, setSending] = useState(false);
  const [km, setKm] = useState<number | null>(null);
  const words = useRef({ T, say });
  words.current = { T, say };

  const end = useCallback(() => {
    remember(null);
    setTrain(null);
    setSending(false);
    setKm(null);
  }, []);

  const stop = useCallback(() => {
    end();
    api.stopSharing().catch(() => {});
  }, [end]);

  const start = useCallback((next: string) => {
    if (!('geolocation' in navigator)) {
      words.current.say(words.current.T('এই browser location দিতে পারে না।', 'This browser cannot share a location.'));
      return;
    }
    remember(next);
    setSending(false);
    setKm(null);
    setTrain(next);
  }, []);

  useEffect(() => {
    if (!train || !online) return;
    let over = false;
    let busy = false;
    let lastSent = 0;
    let wrongPlaces = 0;
    let lock: WakeLockSentinel | null = null;
    const quit = (text: string) => {
      over = true;
      words.current.say(text);
      stop();
    };

    async function send() {
      if (over || busy || document.hidden) return;
      busy = true;
      try {
        const { coords } = await locate();
        if (over || coords.accuracy > MAX_ACCURACY_M) return;
        const { T: t } = words.current;
        const res = await api.sendPosition(train!, {
          lat: coords.latitude,
          lon: coords.longitude,
          speed: coords.speed === null || Number.isNaN(coords.speed) ? null : coords.speed * 3.6,
        });
        if (over) return;
        lastSent = Date.now();
        wrongPlaces = 0;
        setSending(true);
        setKm(res.km);
        if (res.arrived) quit(t('শেষ স্টেশনে পৌঁছেছেন। Location পাঠানো বন্ধ হয়েছে।', 'You have arrived. Location sharing is off.'));
      } catch (err) {
        if (over) return;
        const { T: t } = words.current;
        if (err instanceof ApiError) {
          if (err.status !== 409) return;
          wrongPlaces += 1;
          // One odd position on the way can be a bad fix; at the start it means the wrong train or place
          if (!lastSent || wrongPlaces >= WRONG_PLACES_BEFORE_STOP) quit(`${errorText(err, t)} ${t('Location পাঠানো বন্ধ আছে।', 'Location sharing is off.')}`);
        } else if (err instanceof GeolocationPositionError && err.code === err.PERMISSION_DENIED) {
          quit(t('Location-এর অনুমতি নেই। Browser-এর site settings থেকে Location চালু করুন।', 'Location is blocked. Allow it in the browser settings for this site.'));
        }
      } finally {
        busy = false;
      }
    }

    // A phone that switches its screen off also stops the app, so the screen is kept on where the browser allows it
    async function stayAwake() {
      if (document.hidden) return;
      try {
        const next = await navigator.wakeLock?.request('screen');
        if (over) void next?.release();
        else lock = next ?? null;
      } catch {
        // Low battery or an older browser: the person has to keep the screen on
      }
    }

    function onVisible() {
      if (document.hidden) return;
      void stayAwake();
      if (Date.now() - lastSent > SEND_EVERY_MS / 2) void send();
    }

    void stayAwake();
    void send();
    const timer = window.setInterval(() => void send(), SEND_EVERY_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      over = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => {});
    };
  }, [train, online, stop]);

  return useMemo(() => ({ train, sending, km, start, stop }), [train, sending, km, start, stop]);
}
