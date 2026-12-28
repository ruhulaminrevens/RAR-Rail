/**
 * The moving railway scene behind the loading screen and the sign-in pages. It is plain markup, because
 * vite.config.ts also writes it into index.html, where it has to show before the app's code has loaded.
 * Every moving part is its own element moved by a CSS transform, so it stays smooth while the app starts.
 */
const wheels = (at: number[]) => at.map((x) => `<i class="rs-w" style="--x:${x}"></i>`).join('');
const coach = `<div class="rs-coach"><b></b>${wheels([40, 84, 314, 358])}</div>`;

export const SCENE_HTML =
  '<div class="rs" aria-hidden="true">' +
  '<div class="rs-sky"></div><div class="rs-stars"></div><div class="rs-sun"></div>' +
  ['clouds', 'hills', 'trees', 'station', 'poles', 'track'].map((l) => `<div class="rs-l rs-${l}"></div>`).join('') +
  `<div class="rs-train"><div class="rs-cars">${coach.repeat(4)}` +
  `<div class="rs-engine"><b></b>${wheels([46, 90, 262, 306])}<span class="rs-beam"></span></div></div></div>` +
  '<div class="rs-l rs-field"></div></div>';
