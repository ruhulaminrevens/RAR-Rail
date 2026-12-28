/**
 * Hand-over between this app and the browser extension. The data travels in the part of a link after `#`,
 * which browsers never send to a server. The extension side is `extension/app-link.js` in the RAR-Rail-Assist-Pro repository.
 */
import { STATIONS, TRAIN_BY_NUMBER } from './br-data';
import type { SeatClassCode, TrainDefinition } from './types';

const MAX_LENGTH = 6000;
/** Seat counts change all the time, so older ones are not used. */
export const SEAT_COUNT_TTL_MS = 15 * 60 * 1000;
const RESULT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CLOCK_SLACK_MS = 10 * 60 * 1000;
const CLASS_CODES: SeatClassCode[] = ['AC_B', 'AC_S', 'SNIGDHA', 'F_BERTH', 'F_SEAT', 'F_CHAIR', 'S_CHAIR', 'SHOVAN', 'SHULOV'];

export interface ExtensionSettings {
  /** Empty means: choose by departure time. */
  train: string;
  slot: '00-06' | '06-12' | '12-18' | '18-24';
  backups: Array<[train: string, classCode: string]>;
  count: number;
  min: number;
  comfort: 'strict' | 'balanced' | 'flexible';
  sameRows: boolean;
  flex: boolean;
  coach: string;
  first: string;
  skip: string;
  xtr: boolean;
  release: { date: string; time: string } | null;
  retry: boolean;
  every: number;
  /** Minutes; 0 means until Stop is pressed. */
  limit: number;
  sound: boolean;
  /** Never take a number that leaves exactly one person without a seat: 4 becomes 2, not 3. */
  pairs?: boolean;
  /** Place of this ID among the family IDs that search together, from 0. */
  lane?: [index: number, of: number] | null;
}

export function withExtensionSettings(portalUrl: string, settings: ExtensionSettings, now = Date.now()): string {
  return `${portalUrl}#rar=${encodeURIComponent(JSON.stringify({ v: 1, at: now, ...settings }))}`;
}

export interface HeldSeats {
  kind: 'result';
  at: number;
  train: string;
  classCode: SeatClassCode;
  coach: string;
  seats: string[];
  fromId: string;
  toId: string;
  date: string;
}

export interface SeatCounts {
  kind: 'seats';
  at: number;
  fromId: string;
  toId: string;
  date: string;
  rows: Array<{ train: string; classCode: SeatClassCode; count: number }>;
}

const stationIdOf = (portalName: unknown): string | null => STATIONS.find((s) => s.portalName === portalName)?.id ?? null;

function runsBetween(train: TrainDefinition, fromId: string, toId: string): boolean {
  const from = train.stops.find((s) => s.stationId === fromId);
  const to = train.stops.find((s) => s.stationId === toId);
  return Boolean(from && to && from.seq < to.seq);
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export const isExtensionLink = (hash: string): boolean => /^#(result|seats)=/.test(hash);

/** Reads what an extension sent. Returns null for anything damaged, too old or unknown to this app. */
export function readExtensionLink(hash: string, now = Date.now()): HeldSeats | SeatCounts | null {
  const match = /^#(result|seats)=(.+)$/.exec(hash);
  if (!match || hash.length > MAX_LENGTH) return null;
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(decodeURIComponent(match[2])) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || data.v !== 1 || typeof data.at !== 'number') return null;
  const age = now - data.at;
  const fromId = stationIdOf(data.from);
  const toId = stationIdOf(data.to);
  if (age < -CLOCK_SLACK_MS || !fromId || !toId || !isDate(data.date)) return null;
  const journey = { at: Math.min(data.at, now), fromId, toId, date: data.date };

  if (match[1] === 'seats') {
    if (age > SEAT_COUNT_TTL_MS || !Array.isArray(data.rows)) return null;
    const rows = data.rows.slice(0, 60).flatMap((row: unknown) => {
      if (!Array.isArray(row)) return [];
      const [number, code, count] = row as unknown[];
      const train = TRAIN_BY_NUMBER[String(number)];
      const classCode = train?.classes.find((c) => c === code);
      if (!train || !classCode || !runsBetween(train, fromId, toId)) return [];
      if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > 2000) return [];
      return [{ train: train.number, classCode, count }];
    });
    return rows.length ? { kind: 'seats', ...journey, rows } : null;
  }

  const train = TRAIN_BY_NUMBER[String(data.train)];
  const classCode = CLASS_CODES.find((c) => c === data.cls);
  if (age > RESULT_MAX_AGE_MS || !train || !classCode || !runsBetween(train, fromId, toId)) return null;
  const seats = (Array.isArray(data.seats) ? data.seats : [])
    .filter((s: unknown): s is string => typeof s === 'string' && /^[A-Z][A-Z0-9_]{0,11}-\d{1,3}$/.test(s))
    .slice(0, 4);
  if (!seats.length || typeof data.coach !== 'string' || !/^[A-Z][A-Z0-9_-]{0,11}$/.test(data.coach)) return null;
  return { kind: 'result', ...journey, train: train.number, classCode, coach: data.coach, seats };
}
