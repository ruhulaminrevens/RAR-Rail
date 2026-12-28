import { useCallback, useEffect, useState } from 'react';
import type { RunItem, RunWindow } from '../../../shared/run-windows';
import { api } from './api';

const POLL_MS = 2500;

/** The family's railway windows, read again every few seconds while `watch` is true. */
export function useRunWindows(watch: boolean) {
  const [windows, setWindows] = useState<RunWindow[]>([]);
  const [reached, setReached] = useState(true);

  const refresh = useCallback(
    () =>
      api.getWindows().then(
        (res) => {
          setWindows(res.windows);
          setReached(true);
        },
        () => setReached(false),
      ),
    [],
  );

  useEffect(() => {
    if (!watch) return;
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [watch, refresh]);

  return {
    windows,
    /** False when the last answer of the server did not arrive, so what is shown may be old. */
    reached,
    refresh,
    run: (items: RunItem[], releaseAt: number | null) => api.runWindows(items, releaseAt).then((res) => setWindows(res.windows)),
    stop: () => api.stopWindows().then((res) => setWindows(res.windows)),
  };
}

type PictureInPicture = { requestWindow: (size: { width: number; height: number }) => Promise<Window> };

/** Opens a small window that stays above all others (Chrome and Edge on a PC). Null where the browser has none. */
export async function openFloating(height: number): Promise<Window | null> {
  const pip = (window as unknown as { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture;
  if (!pip) return null;
  try {
    const win = await pip.requestWindow({ width: 340, height });
    for (const node of document.querySelectorAll('style, link[rel="stylesheet"], meta[name="color-scheme"]')) {
      win.document.head.append(win.document.importNode(node, true));
    }
    win.document.title = 'RAR Rail';
    return win;
  } catch {
    return null;
  }
}
