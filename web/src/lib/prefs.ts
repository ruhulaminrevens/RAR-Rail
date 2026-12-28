import { PAGE_KEYS, type PageKey } from './ui';

/** Choices about the look of the app. They stay on this device. */
export const TEXT_SIZES = { small: 0.93, normal: 1, large: 1.1 } as const;
export type TextSize = keyof typeof TEXT_SIZES;

/** Top and bottom of the robot's screen. The first pair is its original colour. */
export const ROBOT_COLOURS = {
  blue: ['#1a2fa8', '#3f6bff'],
  teal: ['#075a55', '#14a89a'],
  green: ['#0d5a2a', '#27a852'],
  purple: ['#46179c', '#8b4cf0'],
  pink: ['#8c1253', '#e0448f'],
  red: ['#8a1414', '#e23c3c'],
  orange: ['#943406', '#ef7a1f'],
  slate: ['#1c2735', '#4d6076'],
} as const;
export type RobotColour = keyof typeof ROBOT_COLOURS;

/** Colour worlds of the app, painted in looks.css. */
export const PALETTES = ['sunrise', 'dusk', 'mono'] as const;
export type Palette = (typeof PALETTES)[number];

export interface LookPrefs {
  palette: Palette;
  textSize: TextSize;
  calm: boolean;
  robot: RobotColour;
  startPage: PageKey;
}

const KEY = 'rar-rail-look-v1';
const DEFAULTS: LookPrefs = { palette: 'sunrise', textSize: 'normal', calm: false, robot: 'blue', startPage: 'home' };
/** The admin page is not offered: it does not exist for everyone who may use the device. */
export const START_PAGES = PAGE_KEYS.filter((key) => key !== 'admin');

export function loadLook(): LookPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<LookPrefs>;
    return {
      palette: PALETTES.find((p) => p === saved.palette) ?? DEFAULTS.palette,
      textSize: saved.textSize && saved.textSize in TEXT_SIZES ? saved.textSize : DEFAULTS.textSize,
      calm: saved.calm === true,
      robot: saved.robot && saved.robot in ROBOT_COLOURS ? saved.robot : DEFAULTS.robot,
      startPage: START_PAGES.find((key) => key === saved.startPage) ?? DEFAULTS.startPage,
    };
  } catch {
    return DEFAULTS;
  }
}

export function applyLook(look: LookPrefs): void {
  const root = document.documentElement;
  root.style.setProperty('--zoom', String(TEXT_SIZES[look.textSize]));
  root.style.setProperty('--bot1', ROBOT_COLOURS[look.robot][0]);
  root.style.setProperty('--bot2', ROBOT_COLOURS[look.robot][1]);
  root.dataset.look = look.palette;
  root.classList.toggle('calm', look.calm);
}

export function saveLook(look: LookPrefs): void {
  applyLook(look);
  try {
    localStorage.setItem(KEY, JSON.stringify(look));
  } catch {
    // Still applied to this window
  }
}
