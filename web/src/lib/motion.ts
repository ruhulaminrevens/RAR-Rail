import { flushSync } from 'react-dom';

/** True when the person or the device asks for less movement. */
export const still = () => document.documentElement.classList.contains('calm') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Which way things move: `next` and `back` between steps, `page` between pages, `look` when the colours change. */
export type Glide = 'next' | 'back' | 'page' | 'look';

/** Applies a change and lets the old screen flow into the new one. Browsers without view transitions just change. */
export function glide(kind: Glide, change: () => void): void {
  const start = document.startViewTransition?.bind(document);
  if (!start || still() || document.hidden) {
    change();
    return;
  }
  const root = document.documentElement;
  root.dataset.glide = kind;
  const run = start(() => flushSync(change));
  // A second change cuts the first one short, which is not an error
  run.ready.catch(() => {});
  run.finished.catch(() => {}).finally(() => {
    if (root.dataset.glide === kind) delete root.dataset.glide;
  });
}
