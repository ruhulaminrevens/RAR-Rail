import { describe, expect, it } from 'vitest';
import { TRAIN_BY_NUMBER } from '../shared/br-data';
import {
  buildDefaultGroupSlots,
  calculateTicketNeed,
  isValidTrainRoute,
  MAX_GROUP_SEATS,
  planSplitJourney,
  resolveOriginDateForBoarding,
  splitGroupSeats,
} from '../shared/planner';
import type { SeatObservation } from '../shared/types';

const NOW_MS = Date.parse('2027-01-05T04:00:00.000Z');
const FRESH_UNTIL = '2027-01-05T05:00:00.000Z';
const STALE_UNTIL = '2027-01-05T03:00:00.000Z';

function obs(fromSeq: number, toSeq: number, count: number | null, state: SeatObservation['state'] = 'KNOWN', validUntil = FRESH_UNTIL): SeatObservation {
  return {
    fromSeq,
    toSeq,
    classCode: 'SNIGDHA',
    state,
    count,
    observedAt: '2027-01-05T03:55:00.000Z',
    validUntil,
    source: 'manual',
  };
}

describe('Smart Split-Journey Matrix Engine', () => {
  const ekota = TRAIN_BY_NUMBER['705'];
  const [DHAKA, TANGAIL, ULLAPARA, SANTAHAR] = ['dhaka', 'tangail', 'ullapara', 'santahar'].map(
    (id) => ekota.stops.find((s) => s.stationId === id)!.seq,
  );

  it('prefers direct route when direct seats >= required', () => {
    const res = planSplitJourney({
      train: ekota,
      fromStationId: 'dhaka',
      toStationId: 'santahar',
      boardingDateIso: '2027-01-10',
      classCode: 'SNIGDHA',
      requiredSeats: 4,
      observations: [obs(DHAKA, SANTAHAR, 4)],
      nowMs: NOW_MS,
    });
    expect(res.status).toBe('DIRECT_AVAILABLE');
    expect(res.bestCandidate?.kind).toBe('DIRECT');
    expect(res.sameCoachVerified).toBe(false);
    expect(res.ticketConfirmed).toBe(false);
  });

  it('finds best 1-break split A->Tangail->Santahar for 4 passengers when direct has 1', () => {
    const res = planSplitJourney({
      train: ekota,
      fromStationId: 'dhaka',
      toStationId: 'santahar',
      boardingDateIso: '2027-01-10',
      classCode: 'SNIGDHA',
      requiredSeats: 4,
      observations: [
        obs(DHAKA, SANTAHAR, 1), // direct
        obs(DHAKA, TANGAIL, 5), // Dhaka -> Tangail
        obs(TANGAIL, SANTAHAR, 4), // Tangail -> Santahar
        obs(DHAKA, ULLAPARA, 3), // Dhaka -> Ullapara
        obs(ULLAPARA, SANTAHAR, 5), // Ullapara -> Santahar
      ],
      nowMs: NOW_MS,
    });
    expect(res.status).toBe('SPLIT_AVAILABLE');
    expect(res.bestCandidate?.hubStation?.id).toBe('tangail');
    expect(res.bestCandidate?.bottleneckSeats).toBe(4);
  });

  it('pauses decision (INCOMPLETE_DATA) instead of coercing STALE leg to 0 for 4 seats', () => {
    const res = planSplitJourney({
      train: ekota,
      fromStationId: 'dhaka',
      toStationId: 'santahar',
      boardingDateIso: '2027-01-10',
      classCode: 'SNIGDHA',
      requiredSeats: 4,
      observations: [
        obs(DHAKA, SANTAHAR, 1),
        obs(DHAKA, TANGAIL, 5),
        obs(TANGAIL, SANTAHAR, 4, 'KNOWN', STALE_UNTIL), // expired -> becomes STALE
        obs(DHAKA, ULLAPARA, 3),
        obs(ULLAPARA, SANTAHAR, 5),
      ],
      nowMs: NOW_MS,
    });
    expect(res.status).toBe('INCOMPLETE_DATA');
    expect(res.bestCandidate).toBeNull();
  });

  it('falls back to Ullapara split for 3 passengers when Tangail leg is STALE', () => {
    const res = planSplitJourney({
      train: ekota,
      fromStationId: 'dhaka',
      toStationId: 'santahar',
      boardingDateIso: '2027-01-10',
      classCode: 'SNIGDHA',
      requiredSeats: 3,
      observations: [
        obs(DHAKA, SANTAHAR, 1),
        obs(DHAKA, TANGAIL, 5),
        obs(TANGAIL, SANTAHAR, 4, 'KNOWN', STALE_UNTIL),
        obs(DHAKA, ULLAPARA, 3),
        obs(ULLAPARA, SANTAHAR, 5),
      ],
      nowMs: NOW_MS,
    });
    expect(res.status).toBe('SPLIT_AVAILABLE');
    expect(res.bestCandidate?.hubStation?.id).toBe('ullapara');
    expect(res.bestCandidate?.bottleneckSeats).toBe(3);
  });

  it('resolves overnight Asia/Dhaka origin_date when boarding after midnight (Drutojan 757 at Natore 00:10)', () => {
    const drutojan = TRAIN_BY_NUMBER['757'];
    const resolved = resolveOriginDateForBoarding(drutojan, 'natore', '2027-01-12');
    expect(resolved.boardingDayOffset).toBe(1);
    expect(resolved.originDateIso).toBe('2027-01-11');
    expect(resolved.runsOnOriginDate).toBe(true);
  });

  it('splits 8 and 10 family seats into compliant 1-4 seat NID slots', () => {
    const slots8 = buildDefaultGroupSlots(8, 'CHA');
    expect(slots8.map((s) => s.seatCount)).toEqual([4, 4]);
    const slots10 = buildDefaultGroupSlots(10, 'CHA');
    expect(slots10.map((s) => s.seatCount)).toEqual([4, 3, 3]);
  });

  it('shares any group size evenly, over as few IDs as possible', () => {
    const sizes = [1, 5, 6, 7, 14, 18].map((seats) => splitGroupSeats(seats).join('+'));
    expect(sizes).toEqual(['1', '3+2', '3+3', '4+3', '4+4+3+3', '4+4+4+3+3']);
    for (let seats = 1; seats <= MAX_GROUP_SEATS; seats++) {
      const slots = splitGroupSeats(seats);
      expect(slots.reduce((a, b) => a + b)).toBe(seats);
      expect(slots).toHaveLength(Math.ceil(seats / 4));
      expect(Math.max(...slots)).toBeLessThanOrEqual(4);
    }
    expect(splitGroupSeats(999)).toHaveLength(15);
  });
});

describe('Ticket need per registered ID', () => {
  it('counts a ticket per passenger on every leg', () => {
    expect(calculateTicketNeed(1, 4)).toEqual({ totalTickets: 4, idsNeeded: 1, exceedsSingleId: false });
    expect(calculateTicketNeed(2, 2)).toEqual({ totalTickets: 4, idsNeeded: 1, exceedsSingleId: false });
    expect(calculateTicketNeed(2, 3)).toEqual({ totalTickets: 6, idsNeeded: 2, exceedsSingleId: true });
    expect(calculateTicketNeed(2, 4)).toEqual({ totalTickets: 8, idsNeeded: 2, exceedsSingleId: true });
  });
});

describe('Train route validation', () => {
  it('accepts only stations the train serves, in travel order', () => {
    const train = TRAIN_BY_NUMBER['705'];
    expect(isValidTrainRoute(train, 'dhaka', 'santahar')).toBe(true);
    expect(isValidTrainRoute(train, 'santahar', 'dhaka')).toBe(false);
    expect(isValidTrainRoute(train, 'dhaka', 'dhaka')).toBe(false);
    expect(isValidTrainRoute(train, 'dhaka', 'coxs_bazar')).toBe(false);
  });
});
