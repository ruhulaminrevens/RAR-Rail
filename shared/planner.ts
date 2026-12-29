import { estimateIndicativeFare, STATION_BY_ID } from './br-data';
import { addDaysToIsoDate, buildOfficialPortalUrl } from './booking-window';
import type {
  JourneyPlanCandidate,
  ObservationState,
  PlannerResult,
  SeatClassCode,
  SeatObservation,
  SplitLeg,
  TrainDefinition,
} from './types';

export function makePairKey(fromSeq: number, toSeq: number, classCode: SeatClassCode): string {
  return `${fromSeq}->${toSeq}:${classCode}`;
}

/**
 * Evaluates whether a SeatObservation is fresh and usable at `nowMs`.
 * Strict Data Hygiene: STALE, UNKNOWN, or ERROR is NEVER coerced into 0.
 */
export function evaluateObservationState(
  obs: SeatObservation | undefined,
  nowMs: number,
): { state: ObservationState; count: number | null } {
  if (!obs) {
    return { state: 'UNKNOWN', count: null };
  }
  if (obs.state !== 'KNOWN' || obs.count === null || obs.count < 0) {
    return { state: obs.state, count: null };
  }
  if (obs.validUntil) {
    const expiryMs = Date.parse(obs.validUntil);
    if (!Number.isNaN(expiryMs) && nowMs > expiryMs) {
      return { state: 'STALE', count: null };
    }
  }
  return { state: 'KNOWN', count: obs.count };
}

/**
 * Resolves origin_date for a train given the passenger's boarding_date at `fromStationId`.
 * Handles Asia/Dhaka overnight trains (e.g. train leaves Dhaka Monday 23:15 -> passenger boards Natore Tuesday 00:10 -> origin_date is Monday!).
 */
export function resolveOriginDateForBoarding(
  train: TrainDefinition,
  fromStationId: string,
  boardingDateIso: string,
): { originDateIso: string; runsOnOriginDate: boolean; boardingDayOffset: number } {
  const stop = train.stops.find((s) => s.stationId === fromStationId);
  const offset = stop?.dayOffset ?? 0;
  const originDateIso = offset > 0 ? addDaysToIsoDate(boardingDateIso, -offset) : boardingDateIso;

  const [y, m, d] = originDateIso.split('-').map(Number);
  const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const runsOnOriginDate = train.offDay === null || train.offDay !== dayOfWeek;

  return { originDateIso, runsOnOriginDate, boardingDayOffset: offset };
}

/** Bangladesh Railway: at most 4 tickets per journey with one registered ID. */
export const MAX_TICKETS_PER_ID = 4;

/**
 * Every leg of a split journey needs its own ticket per passenger, so 4 passengers on 2 legs need 8 tickets.
 * `idsNeeded` is the safe count: it assumes both legs share one ID's per-journey limit.
 */
export function calculateTicketNeed(
  legCount: number,
  passengers: number,
): { totalTickets: number; idsNeeded: number; exceedsSingleId: boolean } {
  const totalTickets = legCount * passengers;
  const idsNeeded = Math.ceil(totalTickets / MAX_TICKETS_PER_ID);
  return { totalTickets, idsNeeded, exceedsSingleId: idsNeeded > 1 };
}

/** True when the train stops at both stations, in that travel direction. */
export function isValidTrainRoute(train: TrainDefinition, fromStationId: string, toStationId: string): boolean {
  const from = train.stops.find((s) => s.stationId === fromStationId);
  const to = train.stops.find((s) => s.stationId === toStationId);
  return Boolean(from && to && from.seq < to.seq);
}

/**
 * Pure 1-Break Split-Journey Planner for the whole group; how many IDs that takes is a separate question.
 * Priority order:
 * 1. Direct route (A -> D) if KNOWN and count >= requiredSeats.
 * 2. Valid 1-break splits (A -> H and H -> D), ranked by:
 *    - Priority high-quota hub first (if tie on bottleneck), or highest bottleneck seats first
 *    - Lowest indicative combined fare
 * 3. If no valid path exists AND relevant legs are STALE/UNKNOWN/ERROR, returns INCOMPLETE_DATA (decision paused, never fakes 0).
 */
export function planSplitJourney(params: {
  train: TrainDefinition;
  fromStationId: string;
  toStationId: string;
  boardingDateIso: string;
  classCode: SeatClassCode;
  requiredSeats: number;
  observations: SeatObservation[];
  nowMs?: number;
}): PlannerResult {
  const { train, fromStationId, toStationId, boardingDateIso, classCode, observations } = params;
  const nowMs = params.nowMs ?? Date.now();
  const requiredSeats = Math.max(1, Math.min(MAX_GROUP_SEATS, Math.floor(params.requiredSeats)));

  const fromStop = train.stops.find((s) => s.stationId === fromStationId);
  const toStop = train.stops.find((s) => s.stationId === toStationId);
  const fromStation = STATION_BY_ID[fromStationId];
  const toStation = STATION_BY_ID[toStationId];

  if (!fromStop || !toStop || !fromStation || !toStation || fromStop.seq >= toStop.seq) {
    return {
      status: 'NO_PATH',
      reason: 'INVALID_STATION_ORDER',
      requiredSeats,
      bestCandidate: null,
      alternatives: [],
      staleOrUnknownPairs: [],
      sameCoachVerified: false,
      ticketConfirmed: false,
    };
  }

  const obsMap = new Map<string, SeatObservation>();
  for (const obs of observations) {
    obsMap.set(makePairKey(obs.fromSeq, obs.toSeq, obs.classCode), obs);
  }

  const staleOrUnknownPairs: PlannerResult['staleOrUnknownPairs'] = [];

  // Step 1: Check Direct A -> D
  const directObs = obsMap.get(makePairKey(fromStop.seq, toStop.seq, classCode));
  const directEval = evaluateObservationState(directObs, nowMs);

  if (directEval.state !== 'KNOWN') {
    staleOrUnknownPairs.push({
      fromStationId,
      toStationId,
      state: directEval.state,
    });
  } else if (directEval.count !== null && directEval.count >= requiredSeats) {
    const directLeg: SplitLeg = {
      fromStop,
      toStop,
      fromStation,
      toStation,
      availableCount: directEval.count,
      state: 'KNOWN',
      observedAt: directObs?.observedAt ?? null,
      portalUrl: buildOfficialPortalUrl(fromStation, toStation, boardingDateIso, classCode),
      estimatedFareBdt: estimateIndicativeFare(train, fromStop.seq, toStop.seq, classCode),
    };
    const directCandidate: JourneyPlanCandidate = {
      kind: 'DIRECT',
      hubStation: null,
      isPriorityHub: false,
      legs: [directLeg],
      bottleneckSeats: directEval.count,
      estimatedTotalFareBdt: directLeg.estimatedFareBdt,
      sameCoachVerified: false,
      ticketConfirmed: false,
    };
    return {
      status: 'DIRECT_AVAILABLE',
      reason: 'DIRECT_ENOUGH_SEATS',
      requiredSeats,
      bestCandidate: directCandidate,
      alternatives: [],
      staleOrUnknownPairs,
      sameCoachVerified: false,
      ticketConfirmed: false,
    };
  }

  // Step 2: Evaluate all 1-break hubs between fromStop and toStop: 1 + 2(n-2) pairs
  const intermediateStops = train.stops.filter((s) => s.seq > fromStop.seq && s.seq < toStop.seq);
  const candidates: JourneyPlanCandidate[] = [];

  for (const hubStop of intermediateStops) {
    const hubStation = STATION_BY_ID[hubStop.stationId];
    if (!hubStation) continue;

    const leg1Obs = obsMap.get(makePairKey(fromStop.seq, hubStop.seq, classCode));
    const leg2Obs = obsMap.get(makePairKey(hubStop.seq, toStop.seq, classCode));
    const leg1Eval = evaluateObservationState(leg1Obs, nowMs);
    const leg2Eval = evaluateObservationState(leg2Obs, nowMs);

    if (leg1Eval.state !== 'KNOWN') {
      staleOrUnknownPairs.push({
        fromStationId,
        toStationId: hubStop.stationId,
        state: leg1Eval.state,
      });
    }
    if (leg2Eval.state !== 'KNOWN') {
      staleOrUnknownPairs.push({
        fromStationId: hubStop.stationId,
        toStationId,
        state: leg2Eval.state,
      });
    }

    if (
      leg1Eval.state === 'KNOWN' &&
      leg2Eval.state === 'KNOWN' &&
      leg1Eval.count !== null &&
      leg2Eval.count !== null &&
      leg1Eval.count >= requiredSeats &&
      leg2Eval.count >= requiredSeats
    ) {
      // Calculate boarding date of Leg 2 if the train crosses midnight between fromStop and hubStop
      const leg2DayShift = Math.max(0, hubStop.dayOffset - fromStop.dayOffset);
      const leg2DateIso = leg2DayShift > 0 ? addDaysToIsoDate(boardingDateIso, leg2DayShift) : boardingDateIso;

      const leg1: SplitLeg = {
        fromStop,
        toStop: hubStop,
        fromStation,
        toStation: hubStation,
        availableCount: leg1Eval.count,
        state: 'KNOWN',
        observedAt: leg1Obs?.observedAt ?? null,
        portalUrl: buildOfficialPortalUrl(fromStation, hubStation, boardingDateIso, classCode),
        estimatedFareBdt: estimateIndicativeFare(train, fromStop.seq, hubStop.seq, classCode),
      };
      const leg2: SplitLeg = {
        fromStop: hubStop,
        toStop,
        fromStation: hubStation,
        toStation,
        availableCount: leg2Eval.count,
        state: 'KNOWN',
        observedAt: leg2Obs?.observedAt ?? null,
        portalUrl: buildOfficialPortalUrl(hubStation, toStation, leg2DateIso, classCode),
        estimatedFareBdt: estimateIndicativeFare(train, hubStop.seq, toStop.seq, classCode),
      };

      candidates.push({
        kind: 'ONE_BREAK',
        hubStation,
        isPriorityHub: train.priorityHubIds.includes(hubStop.stationId),
        legs: [leg1, leg2],
        bottleneckSeats: Math.min(leg1Eval.count, leg2Eval.count),
        estimatedTotalFareBdt: leg1.estimatedFareBdt + leg2.estimatedFareBdt,
        sameCoachVerified: false,
        ticketConfirmed: false,
      });
    }
  }

  candidates.sort((a, b) => {
    // Highest minimum bottleneck seats first
    if (b.bottleneckSeats !== a.bottleneckSeats) return b.bottleneckSeats - a.bottleneckSeats;
    // Priority major quota hubs next
    if (a.isPriorityHub !== b.isPriorityHub) return a.isPriorityHub ? -1 : 1;
    // Lower combined fare next
    return a.estimatedTotalFareBdt - b.estimatedTotalFareBdt;
  });

  if (candidates.length > 0) {
    return {
      status: 'SPLIT_AVAILABLE',
      reason: 'ONE_BREAK_FOUND',
      requiredSeats,
      bestCandidate: candidates[0],
      alternatives: candidates.slice(1),
      staleOrUnknownPairs,
      sameCoachVerified: false,
      ticketConfirmed: false,
    };
  }

  if (staleOrUnknownPairs.length > 0) {
    return {
      status: 'INCOMPLETE_DATA',
      reason: 'STALE_OR_UNKNOWN_LEGS',
      requiredSeats,
      bestCandidate: null,
      alternatives: [],
      staleOrUnknownPairs,
      sameCoachVerified: false,
      ticketConfirmed: false,
    };
  }

  return {
    status: 'NO_PATH',
    reason: 'INSUFFICIENT_SEATS',
    requiredSeats,
    bestCandidate: null,
    alternatives: [],
    staleOrUnknownPairs: [],
    sameCoachVerified: false,
    ticketConfirmed: false,
  };
}

/** 15 IDs with 4 seats each, about one full coach. */
export const MAX_GROUP_SEATS = 60;

/**
 * Shares a group over as few IDs as possible, 4 seats each at most, and as evenly as possible.
 * 5 becomes 3 + 2 rather than 4 + 1, so nobody has to find a single seat alone.
 */
export function splitGroupSeats(totalSeats: number): number[] {
  const seats = Math.max(1, Math.min(MAX_GROUP_SEATS, Math.floor(totalSeats) || 1));
  const ids = Math.ceil(seats / MAX_TICKETS_PER_ID);
  const base = Math.floor(seats / ids);
  return Array.from({ length: ids }, (_, i) => base + (i < seats % ids ? 1 : 0));
}

/** Stored as a group slot's coach when the family has not settled on one. */
export const ANY_COACH = 'ANY';

/** One slot for each ID of a group plan. */
export function buildDefaultGroupSlots(
  totalSeats: number,
  defaultCoach = ANY_COACH,
): Array<{ slotIndex: number; assigneeName: string; seatCount: number; targetCoach: string }> {
  return splitGroupSeats(totalSeats).map((seatCount, i) => ({
    slotIndex: i + 1,
    assigneeName: `Family ID #${i + 1}`,
    seatCount,
    targetCoach: defaultCoach,
  }));
}
