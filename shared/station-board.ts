import { STATION_BY_ID, TRAINS } from './br-data';
import type { CoachPosition, TrainDefinition } from './types';

export interface StationBoardEntry {
  trainNumber: string;
  trainNameEn: string;
  trainNameBn: string;
  zone: TrainDefinition['zone'];
  originNameBn: string;
  destinationNameBn: string;
  arrival: string | null;
  departure: string | null;
  /** Signed delta in minutes relative to reference time (negative = passed recently, positive = arriving soon) */
  deltaMinutes: number;
  status: 'PASSED_RECENTLY' | 'AT_STATION' | 'UPCOMING';
  isOffDay: boolean;
}

function parseHhMmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Computes the Station Board (±windowMinutes, default ±60 min like BD Train Tracking's ±1 hour board)
 * using our verified offline timetable.
 */
export function getStationBoardEntries(
  stationId: string,
  referenceMinutesFromMidnight: number,
  dayOfWeek: number,
  windowMinutes = 60,
): StationBoardEntry[] {
  const results: StationBoardEntry[] = [];

  for (const train of TRAINS) {
    const stop = train.stops.find((s) => s.stationId === stationId);
    if (!stop) continue;

    const eventTime = stop.departure ?? stop.arrival;
    if (!eventTime) continue;

    const eventMinutes = parseHhMmToMinutes(eventTime);
    // Circular shortest signed distance across midnight (1440 min/day)
    let delta = eventMinutes - referenceMinutesFromMidnight;
    if (delta > 720) delta -= 1440;
    if (delta < -720) delta += 1440;

    if (Math.abs(delta) > windowMinutes) continue;

    const originStation = STATION_BY_ID[train.stops[0].stationId];
    const destStation = STATION_BY_ID[train.stops[train.stops.length - 1].stationId];

    // Check off-day adjusted for overnight dayOffset
    const originDow = (dayOfWeek - stop.dayOffset + 7) % 7;
    const isOffDay = train.offDay !== null && train.offDay === originDow;

    let status: StationBoardEntry['status'] = 'UPCOMING';
    if (delta < -3) status = 'PASSED_RECENTLY';
    else if (delta <= 3) status = 'AT_STATION';

    results.push({
      trainNumber: train.number,
      trainNameEn: train.nameEn,
      trainNameBn: train.nameBn,
      zone: train.zone,
      originNameBn: originStation?.nameBn ?? train.stops[0].stationId,
      destinationNameBn: destStation?.nameBn ?? train.stops[train.stops.length - 1].stationId,
      arrival: stop.arrival,
      departure: stop.departure,
      deltaMinutes: delta,
      status,
      isOffDay,
    });
  }

  return results.sort((a, b) => a.deltaMinutes - b.deltaMinutes);
}

export interface CoachPositionResult {
  coach: CoachPosition;
  positionFromEngine: number;
  totalCoaches: number;
  platformZoneEn: 'Front (Near Engine)' | 'Middle Platform' | 'Rear Platform';
  platformZoneBn: 'সামনে (ইঞ্জিনের কাছে)' | 'প্ল্যাটফর্মের মাঝামাঝি' | 'পেছনের অংশে';
}

/**
 * Tells the passenger where on the platform their coach stops ("আপনার বগি কোথায় থামবে").
 */
export function locateCoachOnPlatform(
  train: TrainDefinition,
  coachCode: string,
): CoachPositionResult | null {
  const normalized = coachCode.trim().toUpperCase();
  const idx = train.coaches.findIndex((c) => c.code.toUpperCase() === normalized);
  if (idx === -1) return null;

  const total = train.coaches.length;
  const ratio = idx / Math.max(1, total - 1);

  let platformZoneEn: CoachPositionResult['platformZoneEn'] = 'Middle Platform';
  let platformZoneBn: CoachPositionResult['platformZoneBn'] = 'প্ল্যাটফর্মের মাঝামাঝি';

  if (ratio <= 0.33) {
    platformZoneEn = 'Front (Near Engine)';
    platformZoneBn = 'সামনে (ইঞ্জিনের কাছে)';
  } else if (ratio >= 0.67) {
    platformZoneEn = 'Rear Platform';
    platformZoneBn = 'পেছনের অংশে';
  }

  return {
    coach: train.coaches[idx],
    positionFromEngine: idx,
    totalCoaches: total,
    platformZoneEn,
    platformZoneBn,
  };
}
