import {
  addDaysToIsoDate,
  buildOfficialPortalUrl,
  calculateBookingWindow,
  getDhakaTodayIso,
  type BookingRuleMode,
} from '../../../shared/booking-window';
import {
  DATASET_REVISION,
  estimateIndicativeFare,
  findTrainsBetween,
  searchStations,
  STATION_BY_ID,
  TRAIN_BY_NUMBER,
} from '../../../shared/br-data';
import { answerRailQuery } from '../../../shared/nl-query';
import { resolveOriginDateForBoarding } from '../../../shared/planner';
import { getStationBoardEntries, locateCoachOnPlatform } from '../../../shared/station-board';
import type { SeatClassCode } from '../../../shared/types';
import { getAuthenticatedUser, isPlanActive, json } from '../auth';
import { timingSafeEqual } from '../crypto';
import type { Env } from '../env';

const enc = new TextEncoder();

/**
 * Authorizes strictly read-only RAR-AI tool requests:
 * - Either a valid Bearer RAR_AI_READ_TOKEN (separate service token for external RAR-AI), OR
 * - An approved signed-in RAR Rail session cookie.
 * Never returns personal PNRs, ticket vault records, or account credentials.
 */
async function authorizeAiRead(request: Request, env: Env): Promise<boolean> {
  const authHeader = request.headers.get('authorization') ?? '';
  if (authHeader.startsWith('Bearer ') && env.RAR_AI_READ_TOKEN) {
    const supplied = enc.encode(authHeader.slice(7).trim());
    const expected = enc.encode(env.RAR_AI_READ_TOKEN.trim());
    if (supplied.length === expected.length && timingSafeEqual(supplied, expected)) {
      return true;
    }
  }
  const user = await getAuthenticatedUser(request, env);
  return Boolean(user && isPlanActive(user));
}

export async function handleAiReadRoute(request: Request, path: string, env: Env): Promise<Response> {
  const allowed = await authorizeAiRead(request, env);
  if (!allowed) {
    return json({ error: 'UNAUTHORIZED_AI_READ' }, 401);
  }

  const url = new URL(request.url);
  const now = new Date();
  const asOf = now.toISOString();

  // 1. GET /api/v1/ai/search-runs?from=dhaka&to=santahar&date=2027-01-10&class=SNIGDHA
  if (path === '/api/v1/ai/search-runs' && request.method === 'GET') {
    const fromQ = url.searchParams.get('from') ?? 'dhaka';
    const toQ = url.searchParams.get('to') ?? 'santahar';
    const fromSt = STATION_BY_ID[fromQ] ?? searchStations(fromQ)[0];
    const toSt = STATION_BY_ID[toQ] ?? searchStations(toQ)[0];
    if (!fromSt || !toSt || fromSt.id === toSt.id) {
      return json({ error: 'INVALID_STATIONS', asOf }, 422);
    }

    const dateIso = url.searchParams.get('date') ?? addDaysToIsoDate(getDhakaTodayIso(now), 7);
    const classCode = (url.searchParams.get('class') ?? 'SNIGDHA') as SeatClassCode;
    const trains = findTrainsBetween(fromSt.id, toSt.id);
    const portalUrl = buildOfficialPortalUrl(fromSt, toSt, dateIso, classCode);

    return json({
      asOf,
      datasetRevision: DATASET_REVISION,
      readOnly: true,
      sameCoachVerified: false,
      ticketConfirmed: false,
      route: { from: fromSt.nameEn, fromBn: fromSt.nameBn, to: toSt.nameEn, toBn: toSt.nameBn, date: dateIso, classCode },
      portalUrl,
      trains: trains.map((tr) => {
        const fStop = tr.stops.find((s) => s.stationId === fromSt.id)!;
        const tStop = tr.stops.find((s) => s.stationId === toSt.id)!;
        const origin = resolveOriginDateForBoarding(tr, fromSt.id, dateIso);
        return {
          number: tr.number,
          nameEn: tr.nameEn,
          nameBn: tr.nameBn,
          zone: tr.zone,
          departure: fStop.departure ?? fStop.arrival,
          arrival: tStop.arrival ?? tStop.departure,
          runsOnDate: origin.runsOnOriginDate,
          originDate: origin.originDateIso,
          indicativeFareBdt: estimateIndicativeFare(tr, fStop.seq, tStop.seq, classCode),
          prioritySplitHubs: tr.priorityHubIds.map((id) => STATION_BY_ID[id]?.nameEn ?? id),
        };
      }),
    });
  }

  // 2. GET /api/v1/ai/drop-window?train=705&date=2027-01-10&mode=auto_jan2027_7day
  if (path === '/api/v1/ai/drop-window' && request.method === 'GET') {
    const trainNo = (url.searchParams.get('train') ?? '').trim();
    const train = TRAIN_BY_NUMBER[trainNo];
    if (!train) return json({ error: 'UNKNOWN_TRAIN', asOf }, 404);

    const dateIso = url.searchParams.get('date') ?? addDaysToIsoDate(getDhakaTodayIso(now), 7);
    const mode = (url.searchParams.get('mode') ?? 'auto_jan2027_7day') as BookingRuleMode;
    const win = calculateBookingWindow(dateIso, train.zone, now, mode);

    return json({
      asOf,
      datasetRevision: DATASET_REVISION,
      readOnly: true,
      train: { number: train.number, nameEn: train.nameEn, nameBn: train.nameBn, zone: train.zone },
      bookingWindow: win,
    });
  }

  // 3. GET /api/v1/ai/coach-position?train=705&coach=CHA
  if (path === '/api/v1/ai/coach-position' && request.method === 'GET') {
    const trainNo = (url.searchParams.get('train') ?? '').trim();
    const coach = (url.searchParams.get('coach') ?? 'CHA').trim();
    const train = TRAIN_BY_NUMBER[trainNo];
    if (!train) return json({ error: 'UNKNOWN_TRAIN', asOf }, 404);

    const pos = locateCoachOnPlatform(train, coach);
    if (!pos) return json({ error: 'COACH_NOT_FOUND', asOf }, 404);

    return json({
      asOf,
      datasetRevision: DATASET_REVISION,
      readOnly: true,
      train: { number: train.number, nameEn: train.nameEn, nameBn: train.nameBn, rakeType: train.rakeType },
      position: pos,
    });
  }

  // 4. GET /api/v1/ai/station-board?station=dhaka&window=180
  if (path === '/api/v1/ai/station-board' && request.method === 'GET') {
    const q = url.searchParams.get('station') ?? 'dhaka';
    const station = STATION_BY_ID[q] ?? searchStations(q)[0];
    if (!station) return json({ error: 'UNKNOWN_STATION', asOf }, 404);

    const windowMin = Math.max(30, Math.min(720, Number(url.searchParams.get('window') ?? 180)));
    const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    const entries = getStationBoardEntries(station.id, dhaka.getUTCHours() * 60 + dhaka.getUTCMinutes(), dhaka.getUTCDay(), windowMin);

    return json({
      asOf,
      datasetRevision: DATASET_REVISION,
      readOnly: true,
      station: { id: station.id, nameEn: station.nameEn, nameBn: station.nameBn, code: station.code },
      windowMinutes: windowMin,
      entries,
    });
  }

  // 5. POST /api/v1/ai/ask { query }
  if (path === '/api/v1/ai/ask' && request.method === 'POST') {
    let body: { query?: string };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: 'INVALID_JSON' }, 400);
    }
    const query = (body.query ?? '').trim();
    if (!query) return json({ error: 'EMPTY_QUERY' }, 422);
    return json(answerRailQuery(query, now));
  }

  return json({ error: 'NOT_FOUND' }, 404);
}
