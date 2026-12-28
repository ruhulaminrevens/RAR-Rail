/** Short enough not to be a wait, long enough that a fast start does not flash. */
const MIN_MS = 900;

/** Lets the train on the loading screen of index.html leave, then removes the screen. */
export function endSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash || splash.classList.contains('go')) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.setTimeout(
    () => {
      splash.classList.add('go');
      window.setTimeout(() => splash.remove(), still ? 200 : 800);
    },
    still ? 0 : Math.max(0, MIN_MS - performance.now()),
  );
}
