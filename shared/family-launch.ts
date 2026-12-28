/** Several family IDs that search at the same moment: which coach each looks in first, and who still needs seats. */
import { ANY_COACH, MAX_TICKETS_PER_ID } from './planner';
import type { GroupBookingSlot } from './types';

/** One person can watch about this many windows, and one family rarely needs more at once. */
export const MAX_IDS_AT_ONCE = 4;

type SlotSeats = Pick<GroupBookingSlot, 'seatCount' | 'status' | 'bookedSeats'>;

/** Seats a slot really got. Seat numbers count when they were written down; without them the slot counts as complete. */
export function seatsGot(slot: SlotSeats): number {
  if (slot.status !== 'booked') return 0;
  const numbers = slot.bookedSeats?.match(/\b\d{1,3}\b/g)?.length ?? 0;
  return numbers > 0 ? Math.min(numbers, slot.seatCount) : slot.seatCount;
}

export interface LaunchId {
  slotId: string;
  slotIndex: number;
  seats: number;
  /** True when this ID already holds a part and looks for the rest. */
  rest: boolean;
  /** Coaches to look in first, best first. */
  first: string[];
  /** This ID's place among those that search together, so that they do not want the same seats. */
  lane: [index: number, of: number] | null;
}

/** All coaches, nearest to the given place first. */
function nearest(coaches: string[], start: number): string[] {
  return coaches
    .map((code, i) => ({ code, away: Math.abs(i - start), i }))
    .sort((a, b) => a.away - b.away || a.i - b.i)
    .map((c) => c.code);
}

/**
 * The IDs that still need seats, at most four at a time. An ID starts in its own chosen coach. Otherwise the family
 * starts next to a coach where it already has seats, or each ID starts in a different coach.
 */
export function launchIds(slots: GroupBookingSlot[], coaches: string[]): LaunchId[] {
  const waiting = slots.filter((s) => seatsGot(s) < s.seatCount).slice(0, MAX_IDS_AT_ONCE);
  const held = slots.find((s) => s.status === 'booked' && s.bookedCoach && coaches.includes(s.bookedCoach))?.bookedCoach;
  return waiting.map((slot, i) => {
    const own = slot.status === 'booked' && slot.bookedCoach !== ANY_COACH ? slot.bookedCoach : slot.targetCoach === ANY_COACH ? null : slot.targetCoach;
    const start = own ?? held ?? (coaches.length > 0 ? coaches[i % coaches.length] : null);
    const at = start ? coaches.indexOf(start) : -1;
    const got = seatsGot(slot);
    return {
      slotId: slot.id,
      slotIndex: slot.slotIndex,
      seats: Math.min(MAX_TICKETS_PER_ID, slot.seatCount - got),
      rest: got > 0,
      first: at >= 0 ? nearest(coaches, at) : start ? [start, ...coaches] : [],
      lane: waiting.length > 1 ? [i, waiting.length] : null,
    };
  });
}
