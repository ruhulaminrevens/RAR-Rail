import { addDaysToIsoDate } from './booking-window';
import { TRAINS } from './br-data';
import { toMinutes } from './rail-facts';
import { matchToPath, pointAtKm, trainPath, type GeoPoint } from './rail-map';
import type { TrainDefinition } from './types';

const MINUTE = 60_000;
const DHAKA_OFFSET_MIN = 360;

/** A stop with its times in minutes after midnight of the day the train starts. */
export interface PlannedStop {
  stationId: string;
  km: number;
  arrives: number | null;
  departs: number | null;
}

const plans = new WeakMap<TrainDefinition, PlannedStop[]>();

export function plannedStops(train: TrainDefinition): PlannedStop[] {
  const saved = plans.get(train);
  if (saved) return saved;
  const plan = train.stops.map((s): PlannedStop => {
    const arrives = s.arrival === null ? null : toMinutes(s.arrival) + s.dayOffset * 1440;
    let departs = s.departure === null ? null : toMinutes(s.departure) + s.dayOffset * 1440;
    if (departs !== null && arrives !== null && departs < arrives) departs += 1440;
    return { stationId: s.stationId, km: s.distanceKm, arrives, departs };
  });
  plans.set(train, plan);
  return plan;
}

const startOf = (plan: PlannedStop[]): number => plan[0].departs ?? plan[0].arrives ?? 0;
const endOf = (plan: PlannedStop[]): number => plan[plan.length - 1].arrives ?? plan[plan.length - 1].departs ?? 0;

/** Minutes after midnight (Dhaka) of `runDate`. */
export function runMinutes(runDate: string, atMs: number): number {
  return (atMs - Date.parse(`${runDate}T00:00:00Z`)) / MINUTE + DHAKA_OFFSET_MIN;
}

export function runMinutesToMs(runDate: string, minutes: number): number {
  return Date.parse(`${runDate}T00:00:00Z`) + (minutes - DHAKA_OFFSET_MIN) * MINUTE;
}

const dhakaDate = (atMs: number): string => new Date(atMs + DHAKA_OFFSET_MIN * MINUTE).toISOString().slice(0, 10);
const runsOn = (train: TrainDefinition, date: string): boolean => new Date(`${date}T00:00:00Z`).getUTCDay() !== train.offDay;

/** Where the timetable puts the train, in km from its first station. */
export function plannedKmAt(plan: PlannedStop[], minutes: number): number {
  for (let i = 0; i < plan.length; i++) {
    const here = plan[i];
    const arrives = here.arrives ?? here.departs!;
    const departs = here.departs ?? here.arrives!;
    if (minutes < arrives) {
      if (i === 0) return here.km;
      const last = plan[i - 1];
      const left = last.departs ?? last.arrives!;
      return last.km + ((here.km - last.km) * Math.max(0, minutes - left)) / Math.max(1, arrives - left);
    }
    if (minutes <= departs) return here.km;
  }
  return plan[plan.length - 1].km;
}

/** How late a train is that is at `km` at this minute. While it stands at a stop inside the planned stay it is on time. */
export function delayAt(plan: PlannedStop[], km: number, minutes: number): number {
  for (let i = 0; i < plan.length; i++) {
    const here = plan[i];
    const arrives = here.arrives ?? here.departs!;
    const departs = here.departs ?? here.arrives!;
    if (Math.abs(km - here.km) <= 1) {
      if (minutes > departs) return Math.round(minutes - departs);
      return minutes < arrives && i > 0 ? Math.round(minutes - arrives) : 0;
    }
    if (km < here.km && i > 0) {
      const last = plan[i - 1];
      const left = last.departs ?? last.arrives!;
      return Math.round(minutes - (left + ((arrives - left) * (km - last.km)) / Math.max(0.1, here.km - last.km)));
    }
  }
  return Math.round(minutes - endOf(plan));
}

/** A position counts as this train only up to so far beside its way. Straight links cut corners, so not too tight. */
export const MAX_OFF_ROUTE_KM = 4;
const MAX_EARLY_MIN = 25;
const MAX_LATE_MIN = 12 * 60;
/** Someone may switch sharing on while the train still waits at its first station. */
const BEFORE_START_MIN = 60;

export type PositionMatch = { ok: true; runDate: string; km: number; delay: number } | { ok: false; reason: 'OFF_ROUTE' | 'NOT_RUNNING' };

/** Finds the run and the place of a train from one position, or says why it cannot be this train. */
export function matchPosition(train: TrainDefinition, at: GeoPoint, nowMs: number): PositionMatch {
  const plan = plannedStops(train);
  const path = trainPath(train);
  const today = dhakaDate(nowMs);
  let best: { runDate: string; km: number; delay: number } | null = null;
  let onRoute = false;
  for (const back of [0, 1, 2]) {
    const runDate = addDaysToIsoDate(today, -back);
    const minutes = runMinutes(runDate, nowMs);
    const match = matchToPath(path, at, plannedKmAt(plan, minutes));
    if (!match) return { ok: false, reason: 'NOT_RUNNING' };
    if (match.offKm > MAX_OFF_ROUTE_KM) continue;
    onRoute = true;
    if (!runsOn(train, runDate)) continue;
    const delay = delayAt(plan, match.km, minutes);
    const waiting = match.km <= plan[0].km + 1 && minutes < startOf(plan);
    if (waiting ? minutes < startOf(plan) - BEFORE_START_MIN : delay < -MAX_EARLY_MIN || delay > MAX_LATE_MIN) continue;
    if (!best || Math.abs(delay) < Math.abs(best.delay)) best = { runDate, km: match.km, delay };
  }
  return best ? { ok: true, ...best } : { ok: false, reason: onRoute ? 'NOT_RUNNING' : 'OFF_ROUTE' };
}

/** The chat and the page stay on a run for this long after its planned end. */
const AFTER_END_MIN = 180;

/** The run people mean now: the one under way or just ended, otherwise the next one. */
export function currentRun(train: TrainDefinition, nowMs: number): string {
  const plan = plannedStops(train);
  const today = dhakaDate(nowMs);
  for (let day = -2; day <= 7; day++) {
    const runDate = addDaysToIsoDate(today, day);
    if (runsOn(train, runDate) && runMinutes(runDate, nowMs) <= endOf(plan) + AFTER_END_MIN) return runDate;
  }
  return today;
}

export const runEndMs = (train: TrainDefinition, runDate: string): number => runMinutesToMs(runDate, endOf(plannedStops(train)));

export interface PlannedPosition {
  train: TrainDefinition;
  runDate: string;
  km: number;
}

/** Where one train would be now if it kept to the timetable, or null when no run is under way. */
export function plannedPosition(train: TrainDefinition, nowMs: number): PlannedPosition | null {
  const plan = plannedStops(train);
  const today = dhakaDate(nowMs);
  for (const back of [0, 1, 2]) {
    const runDate = addDaysToIsoDate(today, -back);
    const minutes = runMinutes(runDate, nowMs);
    if (runsOn(train, runDate) && minutes >= startOf(plan) && minutes < endOf(plan)) return { train, runDate, km: plannedKmAt(plan, minutes) };
  }
  return null;
}

/** What the timetable says a train on its way is doing at one moment. */
export interface PlannedMoment extends PlannedPosition {
  /** The stop it stands at, or null while it moves. */
  standing: PlannedStop | null;
  before: PlannedStop;
  /** The stop it comes to next; while it stands, the one after that. */
  next: PlannedStop;
  /** When it reaches `next`. */
  nextAtMs: number;
  /** When it leaves the stop it stands at. */
  leavesAtMs: number | null;
  /** Average speed between the two stops in km/h, 0 while it stands. */
  speed: number;
}

export function plannedMoment(train: TrainDefinition, nowMs: number): PlannedMoment | null {
  const position = plannedPosition(train, nowMs);
  if (!position) return null;
  const plan = plannedStops(train);
  const minutes = runMinutes(position.runDate, nowMs);
  // The run is under way, so there is always a stop still to come
  const i = plan.findIndex((s) => (s.arrives ?? s.departs!) > minutes);
  const [before, next] = [plan[i - 1], plan[i]];
  const [left, arrives] = [before.departs ?? before.arrives!, next.arrives ?? next.departs!];
  const standing = minutes < left ? before : null;
  return {
    ...position,
    standing,
    before,
    next,
    nextAtMs: runMinutesToMs(position.runDate, arrives),
    leavesAtMs: standing && runMinutesToMs(position.runDate, left),
    speed: standing ? 0 : ((next.km - before.km) / Math.max(1, arrives - left)) * 60,
  };
}

export const plannedPositions = (nowMs: number): PlannedPosition[] => TRAINS.flatMap((t) => plannedPosition(t, nowMs) ?? []);

/** One minute of a run, as measured by a member's phone. */
export interface TrackPoint {
  /** Minutes after midnight of the run date. */
  at: number;
  km: number;
  /** Unknown for the first position of a phone that measures no speed. */
  speed: number | null;
}

/** Between two measurements further apart than this, nothing is said about what the train did. */
export const TRACK_GAP_MIN = 6;
const AT_STOP_KM = 1;

/** Measured arrival and departure per stop. A stop inside a gap, or before sharing began, stays unknown. */
export function measuredStops(plan: PlannedStop[], track: TrackPoint[]): Array<{ arrived: number | null; left: number | null }> {
  return plan.map((stop) => {
    const first = track.findIndex((p) => p.km >= stop.km - AT_STOP_KM);
    if (first < 0) return { arrived: null, left: null };
    const gone = track.findIndex((p) => p.km > stop.km + AT_STOP_KM);
    const seenComing = first > 0 && track[first].at - track[first - 1].at <= TRACK_GAP_MIN;
    const seenLeaving = gone > 0 && track[gone].at - track[gone - 1].at <= TRACK_GAP_MIN;
    return { arrived: seenComing ? track[first].at : null, left: seenLeaving ? track[gone - 1].at : null };
  });
}

export interface RunReport {
  startKm: number;
  endKm: number;
  startAt: number;
  endAt: number;
  averageSpeed: number;
  topSpeed: number;
  /** Halts away from the train's own stops. */
  halts: Array<{ km: number; minutes: number }>;
  gaps: Array<{ from: number; to: number }>;
}

const HALT_SPEED = 5;
const HALT_MIN = 3;

export function reportRun(plan: PlannedStop[], track: TrackPoint[]): RunReport | null {
  if (track.length < 2) return null;
  const [first, last] = [track[0], track[track.length - 1]];
  const halts: RunReport['halts'] = [];
  const gaps: RunReport['gaps'] = [];
  let haltFrom: TrackPoint | null = null;
  const closeHalt = (until: number) => {
    if (haltFrom && until - haltFrom.at >= HALT_MIN) halts.push({ km: haltFrom.km, minutes: Math.round(until - haltFrom.at) });
    haltFrom = null;
  };
  track.forEach((p, i) => {
    const before = track[i - 1];
    if (before && p.at - before.at > TRACK_GAP_MIN) {
      closeHalt(before.at);
      gaps.push({ from: before.km, to: p.km });
    }
    const atStop = plan.some((s) => Math.abs(s.km - p.km) <= 1.5);
    if (p.speed !== null && p.speed < HALT_SPEED && !atStop) haltFrom ??= p;
    else closeHalt(p.at);
  });
  closeHalt(last.at);
  return {
    startKm: first.km,
    endKm: last.km,
    startAt: first.at,
    endAt: last.at,
    averageSpeed: Math.round((last.km - first.km) / Math.max(1 / 60, (last.at - first.at) / 60)),
    topSpeed: Math.round(Math.max(...track.map((p) => p.speed ?? 0))),
    halts,
    gaps,
  };
}

export const positionAt = (train: TrainDefinition, km: number): GeoPoint | null => pointAtKm(trainPath(train), km);

// ---- What the server and the app tell each other ----

export interface LiveTrain {
  trainNumber: string;
  runDate: string;
  km: number;
  lat: number;
  lon: number;
  speed: number | null;
  delay: number;
  seenAt: string;
}

export interface LiveTrainDetail {
  live: LiveTrain | null;
  runDate: string;
  onTrain: number;
  followers: number;
  following: boolean;
  track: TrackPoint[];
}

export interface DayReport {
  runDate: string;
  dates: string[];
  track: TrackPoint[];
}

export const TRAIN_STATUSES = ['arrived', 'left', 'halted', 'crossing'] as const;
export type TrainStatus = (typeof TRAIN_STATUSES)[number];

export interface TrainMessage {
  id: string;
  kind: 'text' | 'poll' | 'status';
  userId: string;
  userName: string;
  onTrain: boolean;
  coach: string;
  text: string;
  replyTo: { userName: string; text: string } | null;
  options: Array<{ text: string; votes: number }>;
  myVote: number | null;
  createdAt: string;
}

export const MAX_MESSAGE_CHARS = 500;
export const MAX_POLL_OPTIONS = 4;
/** A chat is deleted this long after the planned end of its run. */
export const CHAT_KEPT_HOURS = 24;
export const TRACK_KEPT_DAYS = 14;
/** Older news than this is not shown as live anywhere. */
export const LIVE_MAX_MIN = 120;
