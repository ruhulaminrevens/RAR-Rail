import {
  addDaysToIsoDate,
  calculateBookingWindow,
  getDhakaTodayIso,
} from './booking-window';
import { formatClock } from './clock';
import { findTrainsBetween, formatFare, quoteFare, STATION_BY_ID } from './br-data';
import {
  detectDateFromQuery,
  extractStationsInOrder,
  extractTrainFromQuery,
  normalizeBengaliDigits,
} from './nl-query';
import { resolveOriginDateForBoarding } from './planner';
import { getStationBoardEntries } from './station-board';
import type { TrainDefinition, TrainStop } from './types';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export interface LegTimes {
  from: TrainStop;
  to: TrainStop;
  departure: string;
  arrival: string;
  minutes: number;
  overnight: boolean;
}

/** Times for one passenger leg, or null when the train does not run that way. */
export function getLegTimes(train: TrainDefinition, fromStationId: string, toStationId: string): LegTimes | null {
  const from = train.stops.find((s) => s.stationId === fromStationId);
  const to = train.stops.find((s) => s.stationId === toStationId);
  if (!from || !to || from.seq >= to.seq) return null;
  const departure = from.departure ?? from.arrival;
  const arrival = to.arrival ?? to.departure;
  if (!departure || !arrival) return null;
  const minutes = (((toMinutes(arrival) - toMinutes(departure)) % 1440) + 1440) % 1440;
  return { from, to, departure, arrival, minutes, overnight: toMinutes(arrival) < toMinutes(departure) };
}

function stationName(id: string): string {
  const st = STATION_BY_ID[id];
  return st ? `${st.nameEn} / ${st.nameBn}` : id;
}

function describeTrain(train: TrainDefinition): string {
  const off = train.offDay === null ? 'runs every day' : `weekly off-day ${WEEKDAYS[train.offDay]}`;
  return `${train.number} ${train.nameEn} / ${train.nameBn} (${off}; classes ${train.classes.join(', ')})`;
}

/**
 * The only facts the AI may use for an answer. Built from the app's own timetable, so the model
 * explains and compares but never supplies a train, time or fare itself.
 */
export function buildRailFacts(question: string, earlierQuestions: string[] = [], now: Date = new Date()): string {
  const current = normalizeBengaliDigits(question);
  const context = normalizeBengaliDigits([question, ...[...earlierQuestions].reverse()].join('\n'));
  // A follow-up such as "ভাড়া কত?" names no station, so the earlier questions fill the gap.
  const ownStations = extractStationsInOrder(current);
  const stations = ownStations.length > 0 ? ownStations : extractStationsInOrder(context);
  const train = extractTrainFromQuery(current) ?? (ownStations.length > 0 ? null : extractTrainFromQuery(context));

  const today = getDhakaTodayIso(now);
  const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const clock = dhaka.toISOString().slice(11, 16);
  const date = detectDateFromQuery(current, now);
  const weekday = WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];

  const lines = [
    `Now in Bangladesh: ${today} ${clock}, ${WEEKDAYS[dhaka.getUTCDay()]}.`,
    `Journey date used below: ${date}, ${weekday}${date === addDaysToIsoDate(today, 7) ? ' (default, 7 days ahead)' : ''}.`,
  ];

  const zone = train?.zone ?? stations[1]?.zone ?? stations[0]?.zone ?? 'west';
  const window = calculateBookingWindow(date, zone, now);
  lines.push(
    `Ticket sale for that date: ${window.isPastJourney ? 'the journey date has passed' : window.isOpenNow ? `open since ${window.opensAtDhakaLabel}` : `opens ${window.opensAtDhakaLabel}`}. Rule: ${window.ruleLabelEn}.`,
  );

  if (stations.length >= 2) {
    const [from, to] = stations;
    const trains = findTrainsBetween(from.id, to.id);
    lines.push(`Direct intercity trains ${stationName(from.id)} to ${stationName(to.id)}: ${trains.length}.`);
    for (const tr of trains.slice(0, 14)) {
      const leg = getLegTimes(tr, from.id, to.id);
      if (!leg) continue;
      const origin = resolveOriginDateForBoarding(tr, from.id, date);
      const fares = tr.classes.map((c) => `${c} ${formatFare(quoteFare(tr, from.id, to.id, c))}`).join(', ');
      lines.push(
        `- ${describeTrain(tr)}: departs ${leg.departure}, arrives ${leg.arrival}${leg.overnight ? ' next day' : ''}, ${Math.floor(leg.minutes / 60)}h ${leg.minutes % 60}m, ${origin.runsOnOriginDate ? 'runs' : 'DOES NOT RUN'} on ${date}; fares ${fares}; split hubs ${tr.priorityHubIds.slice(0, 4).map((id) => STATION_BY_ID[id]?.nameEn ?? id).join(', ')}.`,
      );
    }
  }

  if (train) {
    lines.push(`Train asked about: ${describeTrain(train)}, ${train.rakeType}.`);
    lines.push(
      `Stops: ${train.stops.map((s) => `${STATION_BY_ID[s.stationId]?.nameEn ?? s.stationId} ${s.departure ?? s.arrival}`).join(' > ')}.`,
    );
    lines.push(
      `Coaches from the engine: ${train.coaches.map((c, i) => `#${i} ${c.code} (${c.classCode})`).join(', ')}. Front third is near the engine; the rake can be reversed. This is the usual layout, not checked for this train or day: say so when you use it.`,
    );
  }

  if (stations.length === 1) {
    const board = getStationBoardEntries(stations[0].id, toMinutes(clock), dhaka.getUTCDay(), 180).slice(0, 10);
    lines.push(
      `Station board ${stationName(stations[0].id)}, 3 hours either side of now: ${
        board
          .map((e) => `${e.trainNumber} ${e.trainNameEn} ${e.departure ?? e.arrival}${e.isOffDay ? ' (off today)' : ''}`)
          .join('; ') || 'no intercity train'
      }.`,
    );
  }

  return lines.join('\n');
}

const TIME_PATTERN = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g;
const TAKA_PATTERN = /(?:৳|tk\.?|taka)\s*([\d,]+)|([\d,]+)\s*(?:টাকা|taka|tk)/gi;

/**
 * True when every clock time and fare in the answer also appears in the facts or the question.
 * A made-up time could make someone miss a train, so such an answer is dropped.
 */
export function isGroundedAnswer(answer: string, facts: string, question = ''): boolean {
  const source = normalizeBengaliDigits(`${facts}\n${question}`);
  const text = normalizeBengaliDigits(answer);
  const times = new Set(Array.from(source.matchAll(TIME_PATTERN), (m) => Number(m[1]) * 60 + Number(m[2])));
  for (const m of text.matchAll(TIME_PATTERN)) {
    const value = Number(m[1]) * 60 + Number(m[2]);
    if (!times.has(value) && !(value < 780 && times.has((value + 720) % 1440))) return false;
  }
  const amounts = new Set(Array.from(source.matchAll(/\d[\d,]*/g), (m) => m[0].replace(/,/g, '')));
  for (const m of text.matchAll(TAKA_PATTERN)) {
    if (!amounts.has((m[1] ?? m[2]).replace(/,/g, ''))) return false;
  }
  return true;
}

/**
 * Writes the answer the way the rest of the app does: 12-hour times and one kind of digits.
 * Only a 24-hour time taken from the facts is changed; one the model already wrote as 12-hour stays.
 */
export function toReadableAnswer(answer: string, facts: string): string {
  const known = new Set(Array.from(facts.matchAll(/\b\d{2}:\d{2}\b(?!\s*[AP]M)/g), (m) => m[0]));
  return normalizeBengaliDigits(answer).replace(/\b\d{2}:\d{2}\b(?!\s*[AP]\.?M)/gi, (time) =>
    known.has(time) ? formatClock(time) : time,
  );
}
