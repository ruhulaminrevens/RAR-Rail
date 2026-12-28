/** One train as the official Train Information gives it (railspaapi.shohoz.com, the service behind eticket.railway.gov.bd). */
export interface PortalTrain {
  name: string;
  /** 0 = Sunday ... 6 = Saturday; null = runs daily */
  offDay: number | null;
  /** Portal station name, arrival and departure as HH:MM, in travel order */
  stops: Array<[station: string, arrival: string | null, departure: string | null]>;
}

/** What replaces a train of the built-in timetable, or adds one. */
export type TrainUpdate = { number: string } & (PortalTrain | { gone: true });

export interface TimetableUpdates {
  /** When the last train was compared with the official site */
  checkedAt: string | null;
  updates: TrainUpdate[];
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** No train here runs this long without a stop, so such a gap means a stop in the wrong place */
const MAX_GAP_MIN = 480;
const MAX_BAD_STOPS = 3;

function readClock(value: unknown): string | null {
  const m = typeof value === 'string' ? value.match(/^(\d{1,2}):(\d{2}) ([ap])m\b/i) : null;
  if (!m) return null;
  return `${String((Number(m[1]) % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)).padStart(2, '0')}:${m[2]}`;
}

const minutes = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
/** Minutes from one clock time to the next, also over midnight. */
export const minutesUntil = (from: string, to: string): number => (minutes(to) - minutes(from) + 1440) % 1440;

const titleCase = (text: string): string => text.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase());

/**
 * Reads the answer for one train. Null when the site does not know the train. Throws when the answer makes no sense,
 * so a slip on the site never replaces good times.
 */
export function readPortalTrain(data: unknown): PortalTrain | null {
  const { train_name, days, routes } = (data ?? {}) as { train_name?: unknown; days?: unknown; routes?: unknown };
  if (!Array.isArray(routes) || !Array.isArray(days)) throw new Error('Unknown answer');
  if (!routes.length) return null;

  const off = DAYS.flatMap((day, i) => (days.includes(day) ? [] : [i]));
  if (off.length > 1) throw new Error(`${off.length} off days`);

  const stops: PortalTrain['stops'] = [];
  let bad = 0;
  for (const route of routes as Array<Record<string, unknown>>) {
    const station = typeof route.city === 'string' ? route.city.trim() : '';
    // A halt without a waiting time has only one of the two
    const arrival = readClock(route.arrival_time) ?? readClock(route.departure_time);
    let departure = readClock(route.departure_time) ?? arrival;
    if (!station || station.length > 60 || !arrival || !departure || stops.some((s) => s[0] === station)) {
      bad += 1;
      continue;
    }
    const last = stops.at(-1);
    const gap = last ? minutesUntil(last[2]!, arrival) : 1;
    if (gap === 0 || gap > MAX_GAP_MIN) {
      bad += 1;
      continue;
    }
    if (minutesUntil(arrival, departure) > MAX_GAP_MIN) departure = arrival;
    stops.push([station, arrival, departure]);
  }
  if (bad > MAX_BAD_STOPS || stops.length < 2) throw new Error(`${bad} of ${routes.length} stops unreadable`);
  stops[0][1] = null;
  stops[stops.length - 1][2] = null;

  const name = titleCase(String(train_name ?? '').replace(/\(.*$/, '').trim());
  return { name, offDay: off[0] ?? null, stops };
}

/** Short mark of a train's times, to recognise them. */
export function timesMark(train: PortalTrain): string {
  let hash = 5381;
  for (const c of JSON.stringify([train.offDay, train.stops])) hash = (Math.imul(hash, 33) ^ c.codePointAt(0)!) >>> 0;
  return hash.toString(36);
}

/**
 * Slips on the portal, seen on 28 December 2026: a stop out of order (102), a wrong waiting time (135, 136) or a
 * shuttle's stop listed on the main train (771, 784). The built-in times are right until the portal changes them.
 */
const KNOWN_SLIPS = new Set(['102 bj8bjh', '135 167gkj3', '136 1cvlk5x', '771 rs6u64', '784 bfmfsy']);
export const isKnownSlip = (number: string, train: PortalTrain): boolean => KNOWN_SLIPS.has(`${number} ${timesMark(train)}`);
