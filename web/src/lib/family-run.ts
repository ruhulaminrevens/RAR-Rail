/** What each family ID is doing in the Run step: its plan in the app and its railway window, read together. */
import { ANY_COACH } from '../../../shared/planner';
import { runStatus, type HeldNow, type RunStatus, type RunWindow } from '../../../shared/run-windows';
import type { GroupBookingPlan, GroupBookingSlot, SeatClassCode } from '../../../shared/types';

/** Where one ID is on its way. After `held` the person takes over: OTP and payment. */
export type RunStage = 'ready' | 'armed' | 'searching' | 'held' | 'paid';

export interface Got {
  coach: string;
  seats: number[];
}

export interface IdRun {
  stage: RunStage;
  status: RunStatus;
  /** Which part of the journey it is on, from 0. A broken journey has two. */
  leg: number;
  /** Seats it still needs on that part. */
  want: number;
  /** Seats of every part: bought, or in the checkout of its window. */
  legs: Got[];
  /** The window's own words. */
  message: string;
}

const NOTHING: Got = { coach: '', seats: [] };
const STAGE: Partial<Record<RunStatus, RunStage>> = { sending: 'searching', running: 'searching', paused: 'searching', waiting: 'armed', held: 'held' };

/** The window writes a seat with its coach in front, like KA-26. */
export const gotFrom = (held: HeldNow): Got => ({ coach: held.coach, seats: held.seats.map((s) => Number(s.replace(/^.*-/, ''))) });

/** Seats bought at different times belong to one ID, also when they are in two coaches. */
export function joinSeats(before: Got, more: Got): Got {
  if (!before.seats.length) return more;
  const coaches = [...new Set([...before.coach.split('/'), more.coach])].filter(Boolean);
  return { coach: coaches.join('/'), seats: [...new Set([...before.seats, ...more.seats])] };
}

export function slotGot(slot: GroupBookingSlot | undefined): Got {
  if (slot?.status !== 'booked') return NOTHING;
  const seats = (slot.bookedSeats?.match(/\b\d{1,3}\b/g) ?? []).map(Number);
  return { coach: slot.bookedCoach && slot.bookedCoach !== ANY_COACH ? slot.bookedCoach : '', seats };
}

/** A slot marked as bought without seat numbers counts as complete. */
const complete = (got: Got, seats: number, slot?: GroupBookingSlot) => got.seats.length >= seats || (slot?.status === 'booked' && !slot.bookedSeats);

/** `slots` and `bought` have one entry for each part of the journey. */
export function idRun(seats: number, win: RunWindow | undefined, slotIds: string[], bought: Got[], slots: Array<GroupBookingSlot | undefined> = []): IdRun {
  const open = bought.findIndex((got, k) => !complete(got, seats, slots[k]));
  if (open < 0) return { stage: 'paid', status: 'ready', leg: slotIds.length - 1, want: 0, legs: bought, message: '' };
  const mine = bought[open];
  let status = runStatus(win, slotIds[open]);
  const held = status === 'held' && win?.held ? gotFrom(win.held) : null;
  // The window keeps naming its last seats after they were bought; the ID is then free for the rest
  const news = held !== null && !held.seats.every((s) => mine.seats.includes(s));
  if (held && !news) status = win!.online ? 'ready' : 'offline';
  return {
    stage: STAGE[status] ?? 'ready',
    status,
    leg: open,
    want: seats - mine.seats.length,
    legs: bought.map((got, k) => (k === open && held && news ? joinSeats(got, held) : got)),
    message: win?.state?.message.split('\n')[0] ?? '',
  };
}

/** Where the family as a whole is. */
export function familyStage(ids: IdRun[]): RunStage {
  for (const stage of ['searching', 'armed', 'held'] as const) if (ids.some((r) => r.stage === stage)) return stage;
  return ids.length > 0 && ids.every((r) => r.stage === 'paid') ? 'paid' : 'ready';
}

export interface PlanKey {
  train: string;
  from: string;
  to: string;
  date: string;
  cls: SeatClassCode;
  /** Seats of each ID, or the number of people when any sharing will do. */
  shares: number[] | number;
}

/** The saved plan of this very booking. */
export const findPlan = (plans: GroupBookingPlan[], key: PlanKey): GroupBookingPlan | undefined =>
  plans.find(
    (p) =>
      p.trainNumber === key.train &&
      p.fromStationId === key.from &&
      p.toStationId === key.to &&
      p.journeyDate === key.date &&
      p.classCode === key.cls &&
      (typeof key.shares === 'number' ? p.slots.reduce((sum, s) => sum + s.seatCount, 0) === key.shares : p.slots.map((s) => s.seatCount).join() === key.shares.join()),
  );

/** The name the server gives an ID until somebody writes one. */
export const ownName = (slot: GroupBookingSlot | undefined): string => (slot && !/^(Family )?ID #?\d+$/.test(slot.assigneeName) ? slot.assigneeName : '');
