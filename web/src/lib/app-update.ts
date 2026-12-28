import { useSyncExternalStore } from 'react';

/**
 * A new version installs itself in the background (see vite.config.ts), but a window that is already open keeps
 * running the old one until it is reloaded. This notices that moment, so the app can offer a button for it.
 */
export type UpdateCheck = 'found' | 'latest' | 'failed';

const CHECK_EVERY_MS = 15 * 60_000;
const INSTALL_TIMEOUT_MS = 60_000;

let ready = false;
let clearing = false;
let lastCheck = Date.now();
const listeners = new Set<() => void>();

function announce(): void {
  if (ready || clearing) return;
  ready = true;
  listeners.forEach((tell) => tell());
}

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

/** True once a newer version is on this device and only a reload is missing. */
export const useUpdateReady = (): boolean => useSyncExternalStore(subscribe, () => ready);

const registration = async (): Promise<ServiceWorkerRegistration | undefined> =>
  'serviceWorker' in navigator ? navigator.serviceWorker.getRegistration() : undefined;

/** Resolves when the worker is in use, or with false when its files could not be fetched. */
function installed(worker: ServiceWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => done(false), INSTALL_TIMEOUT_MS);
    function done(ok: boolean) {
      window.clearTimeout(timer);
      worker.removeEventListener('statechange', look);
      resolve(ok);
    }
    function look() {
      if (worker.state === 'activated') done(true);
      else if (worker.state === 'redundant') done(false);
    }
    worker.addEventListener('statechange', look);
    look();
  });
}

/** Asks the server for a newer version now, and waits until it is ready to use. */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (ready) return 'found';
  lastCheck = Date.now();
  try {
    const reg = await registration();
    if (!reg) return 'failed';
    await reg.update();
    const worker = reg.installing ?? reg.waiting;
    if (worker) {
      if (!(await installed(worker))) return 'failed';
      announce();
    }
    return ready ? 'found' : 'latest';
  } catch {
    return 'failed';
  }
}

export function watchForUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  // Without a controller this is the first visit: the page already is the newest version.
  let controlled = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) announce();
    controlled = true;
  });

  // Browsers look for a new version only when a page loads, and an installed app can stay open for days.
  const look = () => {
    if (!document.hidden && navigator.onLine && Date.now() - lastCheck >= CHECK_EVERY_MS) void checkForUpdate();
  };
  window.setInterval(look, 60_000);
  document.addEventListener('visibilitychange', look);
  window.addEventListener('online', look);
}

/** Bytes this site keeps on the device as the browser estimates them, or null when it does not say. */
export async function storedBytes(): Promise<number | null> {
  try {
    return (await navigator.storage.estimate()).usage ?? null;
  } catch {
    return null;
  }
}

export function sizeText(bytes: number): string {
  return bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

async function use(scriptUrl: string): Promise<void> {
  const reg = await navigator.serviceWorker.register(scriptUrl);
  const worker = reg.installing ?? reg.waiting;
  if (worker) await installed(worker);
}

/**
 * Fetches every app file again and reloads. Tickets, plans and choices are in localStorage and stay.
 * The worker is replaced and never unregistered, because unregistering would silently end phone notifications.
 */
export async function clearAndReload(): Promise<void> {
  clearing = true;
  try {
    for (const name of await caches.keys()) await caches.delete(name);
    if (await registration()) {
      // Another address makes the browser install, and so download, the same version again
      await use(`/sw.js?again=${Date.now()}`);
      await use('/sw.js');
    }
  } catch {
    // The reload below still takes the files from the server
  }
  window.location.reload();
}
