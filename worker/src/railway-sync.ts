import type { RailwaySyncStatus } from '../../shared/account';
import { applyTimetable, isBuiltIn, TRAIN_BY_NUMBER } from '../../shared/br-data';
import { isKnownSlip, readPortalTrain, type PortalTrain, type TimetableUpdates, type TrainUpdate } from '../../shared/portal-timetable';
import type { TrainDefinition } from '../../shared/types';
import { logActivity } from './activity';
import type { Env } from './env';
import { broadcast } from './notify';
import { readNoticeBody, readNoticeList } from './railway-notices';

const TRAIN_API = 'https://railspaapi.shohoz.com/v1.0/web/train-routes';
const NOTICE_SITE = 'https://railway.gov.bd';
const RAILWAY = { id: 'railway', name: 'Bangladesh Railway' };

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Trains compared in one five-minute run. All of them take about two hours, from 1 AM in Dhaka. */
export const TRAINS_PER_RUN = 6;
const TRAINS_PER_TAP = 12;
const AT_ONCE = 3;
const NOTICE_EVERY = 2 * HOUR;
const RETRY_AFTER = HOUR;
/** After this many days without an answer for it, a train is taken off the lists. */
const GONE_AFTER_DAYS = 3;
/** Numbers looked up once a week to find trains the app does not have yet. */
const POSSIBLE_NUMBERS = [...Array(150).keys()].map((i) => i + 1).concat([...Array(200).keys()].map((i) => i + 700)).map(String);

const NOTICE_MAX_AGE = 60 * DAY;
const NOTICE_NEWS_AGE = 3 * DAY;
const NOTICES_PER_RUN = 3;

/** 1 AM in Dhaka of the day `nowMs` belongs to. */
const roundStart = (nowMs: number): number => Math.floor((nowMs + 5 * HOUR) / DAY) * DAY - 5 * HOUR;
const iso = (ms: number): string => new Date(ms).toISOString();

async function get(url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, { ...init, headers: { 'user-agent': 'rar-rail', ...init.headers }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} ${res.status}`);
  return res;
}

/** Runs one check, keeps when it last worked, and what went wrong if it did not. */
async function track(env: Env, name: 'notices' | 'trains', nowMs: number, work: () => Promise<void>): Promise<void> {
  let error: string | null = null;
  try {
    await work();
  } catch (err) {
    error = (err instanceof Error ? err.message : 'unknown').slice(0, 200);
    console.error(`Railway ${name}:`, error);
  }
  await env.DB.prepare(
    `INSERT INTO sync_state (name, tried_at, ok_at, error) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT(name) DO UPDATE SET tried_at = ?2, ok_at = COALESCE(?3, ok_at), error = ?4`,
  )
    .bind(name, iso(nowMs), error ? null : iso(nowMs), error)
    .run();
}

interface State {
  name: string;
  tried_at: string;
  ok_at: string | null;
  error: string | null;
}
async function readStates(env: Env): Promise<Record<string, State | undefined>> {
  const { results } = await env.DB.prepare('SELECT * FROM sync_state').all<State>();
  return Object.fromEntries(results.map((s) => [s.name, s]));
}

// ---- Timetable ----

const LOAD_EVERY = 5 * 60_000;
let applied = '[]';
let loadedAt = 0;

async function readUpdates(env: Env): Promise<string> {
  const { results } = await env.DB.prepare(
    'SELECT update_json FROM train_checks WHERE update_json IS NOT NULL ORDER BY number',
  ).all<{ update_json: string }>();
  return `[${results.map((r) => r.update_json).join(',')}]`;
}

/** Lays the newest official times over the built-in timetable of this Worker. It keeps working without them. */
export async function loadTimetable(env: Env, force = false): Promise<void> {
  if (!force && Math.abs(Date.now() - loadedAt) < LOAD_EVERY) return;
  try {
    const updates = await readUpdates(env);
    if (updates !== applied) applyTimetable(JSON.parse(updates) as TrainUpdate[]);
    applied = updates;
    loadedAt = Date.now();
  } catch (err) {
    console.error('Timetable updates:', err instanceof Error ? err.message : 'unknown');
  }
}

export async function getTimetableUpdates(env: Env): Promise<TimetableUpdates> {
  const [updates, state] = await Promise.all([
    readUpdates(env),
    env.DB.prepare(`SELECT ok_at FROM sync_state WHERE name = 'trains'`).first<{ ok_at: string | null }>(),
  ]);
  return { checkedAt: state?.ok_at ?? null, updates: JSON.parse(updates) as TrainUpdate[] };
}

interface Check {
  number: string;
  checked_at: string;
  misses: number;
  update_json: string | null;
  changed_at: string | null;
  problem: string | null;
}

async function askPortal(number: string, nowMs: number): Promise<unknown> {
  const res = await get(TRAIN_API, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: number, departure_date_time: iso(nowMs + 6 * HOUR).slice(0, 10) }),
  });
  return ((await res.json()) as { data?: unknown }).data;
}

/** What is different, in a few words for the activity log. */
function describeChange(before: TrainDefinition | undefined, after: PortalTrain): string {
  if (!before) return `new train · ${after.stops.length} stops`;
  const parts: string[] = [];
  const [first, last] = [after.stops[0], after.stops.at(-1)!];
  if (before.stops[0].departure !== first[2]) parts.push(`departure ${before.stops[0].departure} → ${first[2]}`);
  if (before.stops.at(-1)!.arrival !== last[1]) parts.push(`arrival ${before.stops.at(-1)!.arrival} → ${last[1]}`);
  if (before.stops.length !== after.stops.length) parts.push(`stops ${before.stops.length} → ${after.stops.length}`);
  if (before.offDay !== after.offDay) parts.push('off day');
  return parts.join(' · ') || 'times between the ends';
}

/** The trains not yet looked up since `sinceMs`, the ones the app shows first. */
async function dueTrains(env: Env, sinceMs: number): Promise<{ known: string[]; possible: string[]; checks: Map<string, Check> }> {
  const { results } = await env.DB.prepare('SELECT * FROM train_checks').all<Check>();
  const checks = new Map(results.map((c) => [c.number, c]));
  const before = (number: string, ms: number) => (checks.get(number)?.checked_at ?? '') < iso(ms);
  return {
    known: Object.keys(TRAIN_BY_NUMBER).filter((n) => before(n, sinceMs)),
    possible: POSSIBLE_NUMBERS.filter((n) => !TRAIN_BY_NUMBER[n] && before(n, sinceMs - 6 * DAY)),
    checks,
  };
}

async function checkTrains(env: Env, numbers: string[], checks: Map<string, Check>, nowMs: number): Promise<void> {
  const answers = new Map<string, unknown>();
  const failures = new Map<string, unknown>();
  for (let i = 0; i < numbers.length && failures.size < AT_ONCE; i += AT_ONCE) {
    await Promise.all(
      numbers.slice(i, i + AT_ONCE).map(async (n) => {
        try {
          answers.set(n, await askPortal(n, nowMs));
        } catch (err) {
          failures.set(n, err);
        }
      }),
    );
  }
  // One train failing is a problem of that train; nothing working is a problem of the site
  if (!answers.size) throw [...failures.values()][0];

  const changes: Array<{ number: string; name: string; detail: string }> = [];
  const rows: Check[] = [];
  let missing = 0;
  for (const number of [...answers.keys(), ...failures.keys()]) {
    const old = checks.get(number);
    const before = TRAIN_BY_NUMBER[number];
    const row: Check = {
      number,
      checked_at: iso(nowMs),
      misses: 0,
      update_json: old?.update_json ?? null,
      changed_at: old?.changed_at ?? null,
      problem: null,
    };
    rows.push(row);
    let portal: PortalTrain | null;
    try {
      if (failures.has(number)) throw failures.get(number);
      portal = readPortalTrain(answers.get(number));
    } catch (err) {
      row.misses = old?.misses ?? 0;
      row.problem = err instanceof Error ? err.message : 'unknown';
      continue;
    }
    if (portal) {
      row.update_json = isBuiltIn(number, portal) || isKnownSlip(number, portal) ? null : JSON.stringify({ number, ...portal });
    } else if (before) {
      missing += 1;
      const sameDay = old !== undefined && Date.parse(old.checked_at) >= roundStart(nowMs);
      row.misses = (old?.misses ?? 0) + (sameDay && old.misses > 0 ? 0 : 1);
      if (row.misses >= GONE_AFTER_DAYS) row.update_json = JSON.stringify({ number, gone: true });
    }
    if (row.update_json !== (old?.update_json ?? null)) {
      row.changed_at = iso(nowMs);
      const name = before?.nameEn ?? portal?.name ?? '';
      changes.push({ number, name, detail: portal ? describeChange(before, portal) : 'no longer listed' });
    }
  }
  // Every known train gone at once is a fault of the site, not a new timetable
  if (missing > 2 && missing === rows.filter((r) => TRAIN_BY_NUMBER[r.number]).length) throw new Error('The site returned no trains');

  if (rows.length) {
    await env.DB.batch(
      rows.map((r) =>
        env.DB.prepare(
          `INSERT INTO train_checks (number, checked_at, misses, update_json, changed_at, problem) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(number) DO UPDATE SET checked_at = excluded.checked_at, misses = excluded.misses,
             update_json = excluded.update_json, changed_at = excluded.changed_at, problem = excluded.problem`,
        ).bind(r.number, r.checked_at, r.misses, r.update_json, r.changed_at, r.problem),
      ),
    );
  }
  if (changes.length) {
    for (const c of changes) await logActivity(env, RAILWAY, 'timetable_changed', `${c.number} ${c.name}`, c.detail);
    await loadTimetable(env, true);
  }
}

// ---- Notices ----

async function importNotices(env: Env, nowMs: number): Promise<void> {
  const list = readNoticeList(await (await get(`${NOTICE_SITE}/pages/notices`)).text());
  if (!list.length) throw new Error('No notices found on the page');
  const wanted = list.filter((n) => n.forPassengers && n.publishedMs > nowMs - NOTICE_MAX_AGE);
  if (!wanted.length) return;
  const { results } = await env.DB.prepare(`SELECT id FROM route_notices WHERE id IN (${wanted.map(() => '?').join(',')})`)
    .bind(...wanted.map((n) => n.id))
    .all<{ id: string }>();
  const have = new Set(results.map((r) => r.id));

  for (const notice of wanted.filter((n) => !have.has(n.id)).slice(0, NOTICES_PER_RUN)) {
    const url = NOTICE_SITE + encodeURI(notice.path);
    const body = readNoticeBody(await (await get(url)).text(), notice.title) || 'বিস্তারিত railway-র মূল নোটিশে আছে।';
    await env.DB.prepare(
      `INSERT OR IGNORE INTO route_notices (id, title_bn, title_en, body_bn, body_en, severity, active, created_at, source_url)
       VALUES (?1, ?2, ?2, ?3, ?3, ?4, 1, ?5, ?6)`,
    )
      .bind(notice.id, notice.title, body, notice.urgent ? 'warning' : 'info', iso(notice.publishedMs), url)
      .run();
    await logActivity(env, RAILWAY, 'notice_imported', notice.title);
    if (notice.publishedMs > nowMs - NOTICE_NEWS_AGE) {
      await broadcast(env, 'notice', { title: notice.title, body: body.slice(0, 300), tag: `notice-${notice.id}` });
    }
  }
}

// ---- Entry points ----

/** One small step of the daily work, called by the five-minute run. */
export async function syncRailway(env: Env, nowMs: number): Promise<void> {
  const states = await readStates(env);
  const triedAt = (name: string) => Date.parse(states[name]?.tried_at ?? '1970-01-01');

  if (nowMs - triedAt('notices') >= (states.notices?.error ? RETRY_AFTER : NOTICE_EVERY)) {
    await track(env, 'notices', nowMs, () => importNotices(env, nowMs));
    // The trains wait for the next run, so one run never makes too many requests
    return;
  }
  if (states.trains?.error && nowMs - triedAt('trains') < RETRY_AFTER) return;
  const { known, possible, checks } = await dueTrains(env, roundStart(nowMs));
  const numbers = [...known, ...possible].slice(0, TRAINS_PER_RUN);
  if (numbers.length) await track(env, 'trains', nowMs, () => checkTrains(env, numbers, checks, nowMs));
}

export async function getRailwayStatus(env: Env, sinceMs: number): Promise<RailwaySyncStatus> {
  const [states, { known, checks }] = await Promise.all([readStates(env), dueTrains(env, sinceMs)]);
  const rows = [...checks.values()];
  return {
    notices: { okAt: states.notices?.ok_at ?? null, error: states.notices?.error ?? null },
    trains: {
      total: Object.keys(TRAIN_BY_NUMBER).length,
      left: known.length,
      okAt: states.trains?.ok_at ?? null,
      error: states.trains?.error ?? null,
      changed: rows
        .filter((c) => c.update_json)
        .sort((a, b) => (b.changed_at ?? '').localeCompare(a.changed_at ?? ''))
        .map((c) => ({
          number: c.number,
          name: TRAIN_BY_NUMBER[c.number]?.nameEn ?? '',
          at: c.changed_at ?? c.checked_at,
          gone: 'gone' in (JSON.parse(c.update_json!) as TrainUpdate),
        })),
      problems: rows.filter((c) => c.problem && TRAIN_BY_NUMBER[c.number]).map((c) => ({ number: c.number, problem: c.problem! })),
    },
  };
}

/**
 * The admin's "fetch now". The first call reads the notices; each later one, with the start time of the round,
 * compares the next trains, until none are left.
 */
export async function syncRailwayNow(env: Env, since: number | null): Promise<RailwaySyncStatus & { since: number }> {
  const nowMs = Date.now();
  if (since === null) {
    await track(env, 'notices', nowMs, () => importNotices(env, nowMs));
    return { ...(await getRailwayStatus(env, nowMs)), since: nowMs };
  }
  const { known, checks } = await dueTrains(env, since);
  const numbers = known.slice(0, TRAINS_PER_TAP);
  if (numbers.length) await track(env, 'trains', nowMs, () => checkTrains(env, numbers, checks, nowMs));
  return { ...(await getRailwayStatus(env, since)), since };
}
