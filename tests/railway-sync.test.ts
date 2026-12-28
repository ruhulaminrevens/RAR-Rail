import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTimetable, findTrainsBetween, isBuiltIn, searchStations, STATIONS, TRAIN_BY_NUMBER, TRAINS } from '../shared/br-data';
import { plannedStops } from '../shared/live-train';
import { extractStationsInOrder } from '../shared/nl-query';
import { readPortalTrain, type TimetableUpdates } from '../shared/portal-timetable';
import type { RouteNotice } from '../shared/types';
import type { Env } from '../worker/src/env';
import worker from '../worker/src/index';
import { readNoticeBody, readNoticeList } from '../worker/src/railway-notices';
import { loadTimetable, syncRailway, TRAINS_PER_RUN } from '../worker/src/railway-sync';
import { createTestDb } from './helpers/d1';

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const NOW = Date.parse('2026-12-28T19:30:00Z'); // 1:30 AM in Dhaka

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const portalTime = (hhmm: string) => `${String(Number(hhmm.slice(0, 2)) % 12 || 12).padStart(2, '0')}:${hhmm.slice(3)} ${Number(hhmm.slice(0, 2)) < 12 ? 'am' : 'pm'} BST`;

const STATION = Object.fromEntries(STATIONS.map((s) => [s.id, s.portalName]));

/** The portal's answer for a train, made from the built-in timetable. */
function answerFor(number: string) {
  const t = TRAIN_BY_NUMBER[number];
  if (!t) return { days: [], train_name: '', routes: [] };
  return {
    train_name: `${t.nameEn.toUpperCase()} (${number})`,
    days: DAYS.filter((_, i) => i !== t.offDay),
    routes: t.stops.map((s) => ({
      city: STATION[s.stationId],
      arrival_time: s.arrival && portalTime(s.arrival),
      departure_time: s.departure && portalTime(s.departure),
    })),
  };
}

const ID = (n: number) => String(n).padStart(24, '0');
const row = (n: number, title: string, date: string) =>
  `<tr class="table-tr"> <td class="table-td" data-column="id">১</td> <!-- <td class="table-td">${title}</td>--> <td class="table-td" data-column="title"> ${title} </td> <td class="table-td" data-column="files"> </td> <td class="table-td" data-column="publish_date"> <span>${date}</span> </td> <td class="table-td centered print-none"> <a href="/pages/notices/নোটিশ-abc-${ID(n)}">দেখুন</a> </td> </tr>`;
const RULE = 'জরুরি বিজ্ঞপ্তি: ট্রেনের অগ্রিম টিকেট সংগ্রহের সময়সূচি পরিবর্তন';
const LIST = `<table><tr class="table-tr"><th>নং</th></tr>${row(1, RULE, '২৭-১২-২০২৬')}${row(2, 'সংশোধিত সভার নোটিশ', '২৩-১২-২০২৬')}${row(3, 'ট্রেনের খাবার গাড়ির দরপত্র বিজ্ঞপ্তি', '১৫-১২-২০২৬')}${row(4, 'ঈদে বিশেষ ট্রেন চলাচল', '০১-০৬-২০২৬')}</table>`;
const PAGE = `<rt-renderer data="PHA+"><p><strong>${RULE}</strong></p><p> </p><p>টিকেট ৭ (সাত) দিন আগে &amp; সকাল ৮টায়।</p><script>alert(1)</script></rt-renderer>`;

let trains: Record<string, unknown>;
let asked: string[];
let siteDown: boolean;
let db: ReturnType<typeof createTestDb>;
let env: Env;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  trains = {};
  asked = [];
  siteDown = false;
  db = createTestDb();
  db.addUser('boss', { role: 'admin' });
  env = { DB: db.DB, SESSION_SECRET: 'test-secret' } as unknown as Env;
  applyTimetable([]);
  await loadTimetable(env, true);
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (siteDown) return new Response('', { status: 503 });
    if (url.endsWith('/pages/notices')) return new Response(LIST);
    if (url.includes('/pages/notices/')) return new Response(PAGE);
    const { model } = JSON.parse(String(init?.body)) as { model: string };
    asked.push(model);
    return Response.json({ data: trains[model] ?? answerFor(model) });
  });
});
afterEach(() => {
  applyTimetable([]);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Runs the five-minute job until a whole round is done. */
async function runRound(startMs: number) {
  vi.setSystemTime(startMs);
  for (let i = 0; i < 100; i++) {
    const before = asked.length;
    const now = startMs + i * 5 * MINUTE;
    vi.setSystemTime(now);
    await syncRailway(env, now);
    if (asked.length === before && i > 0 && (i * 5) % 120 !== 0) return;
  }
  throw new Error('The round never ended');
}
const get = async <T>(path: string) => (await (await worker.fetch(new Request(`https://x${path}`), env, {} as ExecutionContext)).json()) as T;

describe('Reading the official timetable', () => {
  it('reads every built-in train back as unchanged', () => {
    for (const t of TRAINS) expect(isBuiltIn(t.number, readPortalTrain(answerFor(t.number))!), t.number).toBe(true);
  });

  it('fills a halt that has only one time and leaves out a stop in the wrong place', () => {
    const answer = answerFor('705');
    answer.routes[1].departure_time = null;
    answer.routes.splice(3, 0, { city: 'Khulna', arrival_time: '03:00 am BST', departure_time: '03:05 am BST' });
    const train = readPortalTrain(answer)!;
    expect(train.stops[1]).toEqual(['Biman_Bandar', '10:38', '10:38']);
    expect(train.stops.some((s) => s[0] === 'Khulna')).toBe(false);
  });

  it('refuses an answer that makes no sense, and knows an unknown train', () => {
    expect(readPortalTrain({ days: [], routes: [] })).toBeNull();
    expect(() => readPortalTrain('<html>')).toThrow();
    expect(() => readPortalTrain({ ...answerFor('705'), days: ['Fri'] })).toThrow('6 off days');
    expect(() => readPortalTrain({ days: DAYS, routes: [{ city: 'Dhaka', arrival_time: null, departure_time: '10:15 am BST' }] })).toThrow();
  });
});

describe('Daily timetable check', () => {
  it('compares every train once a night, a few at a time, and changes nothing when all agree', async () => {
    await runRound(NOW);
    for (const t of TRAINS) expect(asked.filter((n) => n === t.number), t.number).toHaveLength(1);
    expect((await get<TimetableUpdates>('/api/timetable')).updates).toEqual([]);
    expect(db.sql.prepare("SELECT count(*) AS n FROM activity_log WHERE action = 'timetable_changed'").get()).toEqual({ n: 0 });

    const before = asked.length;
    await syncRailway(env, Date.now() + 5 * MINUTE);
    expect(asked.length).toBe(before);
    // The next night only the known trains again, not the number search
    asked = [];
    await runRound(NOW + DAY);
    expect(new Set(asked).size).toBe(TRAINS.length);
  });

  it('takes a new time, a new stop and a new train into the app and the log', async () => {
    const ekota = answerFor('705');
    ekota.routes[0].departure_time = '10:30 am BST';
    ekota.routes.splice(4, 0, { city: 'Natun_Para', arrival_time: '12:15 pm BST', departure_time: '12:16 pm BST' });
    trains = {
      705: ekota,
      840: {
        train_name: 'NOTUN EXPRESS (840)',
        days: DAYS,
        routes: [
          { city: 'Dhaka', arrival_time: null, departure_time: '11:00 pm BST' },
          { city: 'Santahar', arrival_time: '04:10 am BST', departure_time: null },
        ],
      },
    };
    await runRound(NOW);

    const train = TRAIN_BY_NUMBER['705'];
    expect(train.stops[0].departure).toBe('10:30');
    expect(train.nameBn).toBe('একতা এক্সপ্রেস');
    expect(train.stops.map((s) => s.distanceKm)).toEqual([...train.stops.map((s) => s.distanceKm)].sort((a, b) => a - b));
    expect(plannedStops(train)[0].departs).toBe(630);
    expect(searchStations('natun para')[0].portalName).toBe('Natun_Para');
    expect(extractStationsInOrder('Dhaka to Natun Para').map((s) => s.portalName)).toEqual(['Dhaka', 'Natun_Para']);
    expect(findTrainsBetween('dhaka', 'santahar').map((t) => t.number)).toContain('840');
    expect(TRAIN_BY_NUMBER['840'].stops[1]).toMatchObject({ arrival: '04:10', dayOffset: 1, distanceKm: 280 });

    const { updates } = await get<TimetableUpdates>('/api/timetable');
    expect(updates.map((u) => u.number)).toEqual(['705', '840']);
    const log = db.sql.prepare("SELECT subject, detail FROM activity_log WHERE action = 'timetable_changed' ORDER BY subject").all();
    expect(log).toEqual([
      { subject: '705 Ekota Express', detail: 'departure 10:15 → 10:30 · stops 24 → 25' },
      { subject: '840 Notun Express', detail: 'new train · 2 stops' },
    ]);

    // Back to the old times on the next night
    trains = { 840: trains['840'] };
    applyTimetable([]);
    const old = answerFor('705');
    trains['705'] = old;
    await loadTimetable(env, true);
    await runRound(NOW + DAY);
    expect(TRAIN_BY_NUMBER['705'].stops[0].departure).toBe('10:15');
  });

  it('takes a train off the lists only after three days without it, and keeps its details', async () => {
    trains['705'] = { train_name: '', days: [], routes: [] };
    await runRound(NOW);
    await runRound(NOW + DAY);
    expect(TRAINS.some((t) => t.number === '705')).toBe(true);
    await runRound(NOW + 2 * DAY);
    expect(TRAINS.some((t) => t.number === '705')).toBe(false);
    expect(TRAIN_BY_NUMBER['705'].nameEn).toBe('Ekota Express');
  });

  it('keeps the old times when the site is down, answers nonsense or suddenly has no trains', async () => {
    trains['705'] = { days: DAYS, routes: 'soon' };
    await runRound(NOW);
    expect(TRAIN_BY_NUMBER['705'].stops).toHaveLength(24);
    expect(db.sql.prepare('SELECT number, problem FROM train_checks WHERE problem IS NOT NULL').all()).toEqual([{ number: '705', problem: 'Unknown answer' }]);

    trains = Object.fromEntries(TRAINS.map((t) => [t.number, { train_name: '', days: [], routes: [] }]));
    asked = [];
    const next = NOW + DAY;
    await syncRailway(env, next); // notices
    await syncRailway(env, next + 5 * MINUTE);
    expect(asked).toHaveLength(TRAINS_PER_RUN);
    expect(db.sql.prepare("SELECT error FROM sync_state WHERE name = 'trains'").get()).toEqual({ error: 'The site returned no trains' });
    // After a failure it waits an hour before asking again
    await syncRailway(env, next + 10 * MINUTE);
    expect(asked).toHaveLength(TRAINS_PER_RUN);

    siteDown = true;
    await syncRailway(env, next + 70 * MINUTE);
    expect(db.sql.prepare("SELECT error FROM sync_state WHERE name = 'trains'").get()).toEqual({ error: 'railspaapi.shohoz.com 503' });
    expect(TRAINS.length).toBeGreaterThanOrEqual(150);
  });
});

describe('Railway notices', () => {
  it('reads the list and tells passenger notices from office ones', () => {
    const list = readNoticeList(LIST);
    expect(list.map((n) => [n.id, n.forPassengers])).toEqual([
      [`br-${ID(1)}`, true],
      [`br-${ID(2)}`, false],
      [`br-${ID(3)}`, false],
      [`br-${ID(4)}`, true],
    ]);
    expect(new Date(list[0].publishedMs).toISOString()).toBe('2026-12-27T06:00:00.000Z');
    expect(readNoticeBody(PAGE, RULE)).toContain('টিকেট ৭ (সাত) দিন আগে & সকাল ৮টায়।');
    expect(readNoticeBody(PAGE, RULE)).not.toMatch(/[<>]|alert/);
  });

  it('publishes a new passenger notice once, and leaves it hidden when the admin hid it', async () => {
    await syncRailway(env, NOW);
    const shown = async () => (await get<{ notices: RouteNotice[] }>('/api/notices')).notices;
    expect((await shown()).map((n) => [n.id, n.severity])).toEqual([[`br-${ID(1)}`, 'warning']]);
    expect((await shown())[0].sourceUrl).toMatch(/^https:\/\/railway\.gov\.bd\/pages\/notices\/%/);

    db.sql.exec('UPDATE route_notices SET active = 0');
    await syncRailway(env, NOW + 3 * 60 * MINUTE);
    expect(await shown()).toEqual([]);
    expect(db.sql.prepare("SELECT count(*) AS n FROM activity_log WHERE action = 'notice_imported'").get()).toEqual({ n: 1 });
  });

  it('leaves the home page after a month', async () => {
    await syncRailway(env, NOW);
    vi.setSystemTime(NOW + 31 * DAY);
    expect((await get<{ notices: RouteNotice[] }>('/api/notices')).notices).toEqual([]);
  });

  it('only lets the admin fetch by hand', async () => {
    const res = await worker.fetch(new Request('https://x/api/admin/railway', { method: 'POST' }), env, {} as ExecutionContext);
    expect(res.status).toBe(401);
  });
});
