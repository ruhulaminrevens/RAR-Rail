/** The one booking flow: how a group is shared over IDs, which backups are proposed, and what the ID cards show. */
import { DHAKA_OFFSET_MS, getDhakaTodayIso } from '../../../shared/booking-window';
import { findTrainsBetween, quoteFare } from '../../../shared/br-data';
import { launchIds, MAX_IDS_AT_ONCE } from '../../../shared/family-launch';
import { ANY_COACH, MAX_TICKETS_PER_ID, resolveOriginDateForBoarding, splitGroupSeats } from '../../../shared/planner';
import { getLegTimes, toMinutes, type LegTimes } from '../../../shared/rail-facts';
import type { GroupBookingSlot, SeatClassCode, TrainDefinition } from '../../../shared/types';

type FareQuote = NonNullable<ReturnType<typeof quoteFare>>;

export type BookStep = 'way' | 'run' | 'ticket';

export interface TrainOnRoute {
  train: TrainDefinition;
  leg: LegTimes;
  /** It can still be boarded that day. */
  runs: boolean;
  /** It is a train of today that has left the boarding station by its timetable. */
  left: boolean;
}

/** Departure time ranges, the same four the extension knows. */
export const SLOTS = [
  { id: '12am–6am', from: 0, bn: 'রাত 12–6', en: '12–6 AM' },
  { id: '6am–12pm', from: 360, bn: 'সকাল 6–12', en: '6 AM–12' },
  { id: '12pm–6pm', from: 720, bn: 'দুপুর 12–6', en: '12–6 PM' },
  { id: '6pm–12am', from: 1080, bn: 'সন্ধ্যা 6–12', en: '6 PM–12' },
] as const;

export const SLOT_IDS: Record<string, '00-06' | '06-12' | '12-18' | '18-24'> = {
  '12am–6am': '00-06',
  '6am–12pm': '06-12',
  '12pm–6pm': '12-18',
  '6pm–12am': '18-24',
};

export function inSlot(departure: string, slot: string): boolean {
  const range = SLOTS.find((s) => s.id === slot);
  if (!range) return true;
  const at = toMinutes(departure);
  return at >= range.from && at < range.from + 360;
}

export function trainsOnRoute(from: string, to: string, date: string, now = new Date()): TrainOnRoute[] {
  const today = date === getDhakaTodayIso(now);
  const minute = toMinutes(new Date(now.getTime() + DHAKA_OFFSET_MS).toISOString().slice(11, 16));
  return findTrainsBetween(from, to)
    .flatMap((train) => {
      const leg = getLegTimes(train, from, to);
      if (!leg) return [];
      const left = today && toMinutes(leg.departure) < minute;
      return [{ train, leg, left, runs: !left && resolveOriginDateForBoarding(train, from, date).runsOnOriginDate }];
    })
    .sort((a, b) => toMinutes(a.leg.departure) - toMinutes(b.leg.departure));
}

/** The fastest train that runs that day and sells the class. */
export function suggestTrain(list: TrainOnRoute[], cls: SeatClassCode): TrainOnRoute | undefined {
  const usable = list.filter((t) => t.runs);
  const withClass = usable.filter((t) => t.train.classes.includes(cls));
  return [...(withClass.length ? withClass : usable)].sort((a, b) => a.leg.minutes - b.leg.minutes)[0];
}

/** Two other trains with the same class that leave closest to the chosen one. */
export function suggestBackups(list: TrainOnRoute[], chosen: TrainOnRoute | undefined, cls: SeatClassCode): string[] {
  if (!chosen) return [];
  const at = toMinutes(chosen.leg.departure);
  return list
    .filter((t) => t.runs && t.train.number !== chosen.train.number && t.train.classes.includes(cls))
    .sort((a, b) => Math.abs(toMinutes(a.leg.departure) - at) - Math.abs(toMinutes(b.leg.departure) - at))
    .slice(0, 2)
    .map((t) => `${t.train.number} ${cls}`);
}

/**
 * People for each ID. On a broken journey every person needs one ticket for each part, and both parts count towards
 * the ID's limit of 4, so an ID then carries 2 people.
 */
export function peoplePerId(people: number, legs: number): number[] {
  if (legs <= 1) return splitGroupSeats(people);
  const each = Math.floor(MAX_TICKETS_PER_ID / legs);
  const ids = Math.ceil(people / each);
  return Array.from({ length: ids }, (_, i) => Math.min(each, people - i * each));
}

export interface IdPlan {
  index: number;
  seats: number;
  /** Coach it looks in first, or empty. */
  coach: string;
  /** Every coach of the class, in the order it looks. */
  first: string[];
  /** IDs search four at a time; the rest follow in the next round. */
  round: number;
}

/** `own` names the coach chosen for single IDs; the others start at `wanted`, or each in a different coach. */
export function planIds(shares: number[], coaches: string[], wanted: string, own: Array<string | undefined> = []): IdPlan[] {
  const coachOf = (i: number) => (own[i] && coaches.includes(own[i]) ? own[i] : '');
  return shares.map((seats, i) => {
    const round = Math.floor(i / MAX_IDS_AT_ONCE);
    const slots = shares.slice(round * MAX_IDS_AT_ONCE, (round + 1) * MAX_IDS_AT_ONCE).map(
      (seatCount, k): GroupBookingSlot => ({
        id: String(k),
        planId: '',
        slotIndex: k + 1,
        assigneeName: '',
        seatCount,
        targetCoach: coachOf(round * MAX_IDS_AT_ONCE + k) || wanted || ANY_COACH,
        status: 'ready',
        bookedCoach: null,
        bookedSeats: null,
        updatedAt: '',
      }),
    );
    const first = launchIds(slots, coaches)[i % MAX_IDS_AT_ONCE]?.first ?? [];
    return { index: i, seats, round, coach: first[0] ?? '', first };
  });
}

/** Fare of one person for the whole way, over one or more parts. */
export function wayFare(train: TrainDefinition, stops: string[], cls: SeatClassCode): FareQuote | null {
  const quotes = stops.slice(1).map((to, i) => quoteFare(train, stops[i], to, cls));
  if (quotes.some((q) => !q)) return null;
  return { amount: quotes.reduce((sum, q) => sum + q!.amount, 0), official: quotes.every((q) => q!.official) };
}
