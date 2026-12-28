/** Runs started from this app in the railway windows of the family. The extension side is `extension/app-run.js` in RAR-Rail-Assist-Pro. */
import type { ExtensionSettings } from './extension-link';

/** The first extension version that can be started from the app. */
export const RUN_EXTENSION_VERSION = '0.12.0';
/** A Run that no window picked up in this time is dropped, so that it never starts by surprise later. */
export const COMMAND_TTL_MS = 60_000;
export const LINK_CODE_TTL_MS = 30 * 60_000;
/** A Run can wait at most this long for the tickets to open. */
export const MAX_WAIT_MS = 24 * 60 * 60_000;

export interface HeldNow {
  coach: string;
  seats: string[];
}

/** What a railway window reports about itself. */
export interface WindowState {
  phase: string;
  busy: boolean;
  error: boolean;
  visible: boolean;
  message: string;
  /** The Run from the app that this state belongs to. */
  run: string | null;
  held: HeldNow | null;
}

export interface RunWindow {
  number: number;
  linked: boolean;
  online: boolean;
  version: string | null;
  state: WindowState | null;
  /** The last Run sent from the app. */
  command: { id: string; slotId: string; taken: boolean; expired: boolean; releaseAt: number | null } | null;
  /** Seats that Run brought to checkout. */
  held: HeldNow | null;
}

export interface RunTrip {
  from: string;
  to: string;
  date: string;
  className: string;
}

export interface RunItem {
  number: number;
  slotId: string;
  trip: RunTrip;
  settings: ExtensionSettings;
}

export type RunStatus =
  | 'unlinked'
  | 'offline'
  | 'ready'
  | 'user'
  | 'sending'
  | 'waiting'
  | 'missed'
  | 'running'
  | 'paused'
  | 'held'
  | 'stopped'
  | 'failed'
  | 'other';

/** What one family ID of a plan is doing, as far as its window has told. */
export function runStatus(win: RunWindow | undefined, slotId: string): RunStatus {
  if (!win?.linked) return 'unlinked';
  const { state, command } = win;
  const mine = command?.slotId === slotId;
  if (mine && win.held) return 'held';
  if (!win.online) return 'offline';
  if (mine && !command.taken) {
    if (command.expired) return 'missed';
    return command.releaseAt ? 'waiting' : 'sending';
  }
  if (command && !command.taken && !command.expired) return 'other';
  if (!state) return 'ready';
  if (state.busy) {
    if (!mine || state.run !== command.id) return 'other';
    return state.phase === 'paused' ? 'paused' : state.phase === 'armed' ? 'waiting' : 'running';
  }
  if (state.phase === 'needs_user') return 'user';
  if (mine && state.run === command.id) {
    if (state.error) return 'failed';
    if (state.phase === 'cancelled') return 'stopped';
    // Continue was pressed and the checkout page is still loading
    if (state.phase === 'continue_dispatched' || state.phase === 'checkout_observed') return 'running';
  }
  return 'ready';
}

/** The window can take a new Run now. */
export const canRun = (status: RunStatus): boolean => ['ready', 'user', 'missed', 'stopped', 'failed'].includes(status);
/** There is something to stop. */
export const canStop = (status: RunStatus): boolean => ['sending', 'waiting', 'running', 'paused'].includes(status);
