import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import {
  CHAT_KEPT_HOURS,
  currentRun,
  LIVE_MAX_MIN,
  matchPosition,
  MAX_MESSAGE_CHARS,
  MAX_POLL_OPTIONS,
  plannedStops,
  runEndMs,
  runMinutes,
  TRACK_KEPT_DAYS,
  TRAIN_STATUSES,
  type DayReport,
  type LiveTrain,
  type LiveTrainDetail,
  type TrackPoint,
  type TrainMessage,
  type TrainStatus,
} from '../../../shared/live-train';
import type { PublicUser, TrainDefinition } from '../../../shared/types';
import { json } from '../auth';
import type { Env } from '../env';
import { notifyUser, type Notification, type Recipient } from '../notify';

const MINUTE = 60_000;
/** Without news for this long, a phone is no longer counted as on the train. */
const SHARE_FRESH_MIN = 10;
const MAX_TRAIN_SPEED = 130;
const MOVING_SPEED = 15;
const MESSAGES_SHOWN = 100;
/** One Worker call may make only a limited number of requests. */
const FOLLOWERS_TOLD = 15;

const ago = (minutes: number): string => new Date(Date.now() - minutes * MINUTE).toISOString();

async function readBody<T>(request: Request): Promise<Partial<T>> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === 'object' ? (body as Partial<T>) : {};
}

const invalid = (message: string): Response => json({ error: 'VALIDATION_ERROR', message }, 422);

interface LiveRow {
  train_number: string;
  run_date: string;
  km: number;
  lat: number;
  lon: number;
  speed: number | null;
  delay_minutes: number;
  seen_at: string;
}

const toLive = (r: LiveRow): LiveTrain => ({
  trainNumber: r.train_number,
  runDate: r.run_date,
  km: r.km,
  lat: r.lat,
  lon: r.lon,
  speed: r.speed,
  delay: r.delay_minutes,
  seenAt: r.seen_at,
});

async function findLive(env: Env, trainNumber: string): Promise<LiveTrain | null> {
  const row = await env.DB.prepare('SELECT * FROM live_trains WHERE train_number = ? AND seen_at >= ? ORDER BY seen_at DESC LIMIT 1')
    .bind(trainNumber, ago(LIVE_MAX_MIN))
    .first<LiveRow>();
  return row ? toLive(row) : null;
}

/** The run the page and the chat are about. A very late train stays on its run while someone reports it. */
async function runOf(env: Env, train: TrainDefinition): Promise<{ live: LiveTrain | null; runDate: string }> {
  const live = await findLive(env, train.number);
  return { live, runDate: live?.runDate ?? currentRun(train, Date.now()) };
}

async function readTrack(env: Env, trainNumber: string, runDate: string): Promise<TrackPoint[]> {
  const { results } = await env.DB.prepare(
    'SELECT at_minute AS at, km, speed FROM train_track WHERE train_number = ? AND run_date = ? ORDER BY at_minute',
  )
    .bind(trainNumber, runDate)
    .all<TrackPoint>();
  return results;
}

async function handleList(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT * FROM live_trains WHERE seen_at >= ? ORDER BY seen_at DESC')
    .bind(ago(LIVE_MAX_MIN))
    .all<LiveRow>();
  return json({ trains: results.map(toLive) });
}

async function handleDetail(user: PublicUser, train: TrainDefinition, env: Env): Promise<Response> {
  const { live, runDate } = await runOf(env, train);
  const [track, shares, follows] = await Promise.all([
    readTrack(env, train.number, runDate),
    env.DB.prepare('SELECT COUNT(*) AS n FROM live_shares WHERE train_number = ? AND run_date = ? AND updated_at >= ?')
      .bind(train.number, runDate, ago(SHARE_FRESH_MIN))
      .first<{ n: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(user_id = ?), 0) AS mine FROM train_follows WHERE train_number = ?')
      .bind(user.id, train.number)
      .first<{ n: number; mine: number }>(),
  ]);
  const detail: LiveTrainDetail = {
    live,
    runDate,
    track,
    onTrain: shares?.n ?? 0,
    followers: follows?.n ?? 0,
    following: Boolean(follows?.mine),
  };
  return json(detail);
}

async function handleDay(train: TrainDefinition, date: string | null, env: Env): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT DISTINCT run_date FROM train_track WHERE train_number = ? ORDER BY run_date DESC')
    .bind(train.number)
    .all<{ run_date: string }>();
  const dates = results.map((r) => r.run_date);
  const runDate = date && dates.includes(date) ? date : (dates[0] ?? currentRun(train, Date.now()));
  const report: DayReport = { runDate, dates, track: dates.length ? await readTrack(env, train.number, runDate) : [] };
  return json(report);
}

async function tellFollowers(env: Env, train: TrainDefinition, exceptUserId: string, note: Omit<Notification, 'path' | 'tag'>): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT u.id, u.telegram_chat_id, p.prefs_json
     FROM train_follows f JOIN users u ON u.id = f.user_id LEFT JOIN notify_prefs p ON p.user_id = u.id
     WHERE f.train_number = ? AND u.status = 'approved' AND u.id <> ?
       AND (u.telegram_chat_id IS NOT NULL OR EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id = u.id))
     ORDER BY f.created_at LIMIT ?`,
  )
    .bind(train.number, exceptUserId, FOLLOWERS_TOLD)
    .all<Recipient>();
  for (const follower of results) {
    await notifyUser(env, follower, 'train', { ...note, path: `/?page=board&train=${train.number}`, tag: `train-${train.number}` });
  }
}

async function handlePosition(user: PublicUser, train: TrainDefinition, request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const body = await readBody<{ lat: number; lon: number; speed: number | null }>(request);
  const { lat, lon } = body;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) {
    return invalid('A position is required.');
  }
  const nowMs = Date.now();
  const match = matchPosition(train, { lat, lon }, nowMs);
  if (!match.ok) return json({ error: match.reason }, 409);
  const { runDate, km, delay } = match;
  const seenAt = new Date(nowMs).toISOString();

  const [share, previous] = await Promise.all([
    env.DB.prepare('SELECT train_number, run_date, start_km, moved FROM live_shares WHERE user_id = ?')
      .bind(user.id)
      .first<{ train_number: string; run_date: string; start_km: number; moved: number }>(),
    findLive(env, train.number),
  ]);
  const known = previous?.runDate === runDate ? previous : null;
  const sinceMin = known ? (nowMs - Date.parse(known.seenAt)) / MINUTE : Infinity;
  const measured = typeof body.speed === 'number' && body.speed >= 0 ? body.speed : null;
  const worked = known && sinceMin >= 0.5 && sinceMin <= 5 ? Math.max(0, ((km - known.km) / sinceMin) * 60) : null;
  const speed = measured === null && worked === null ? null : Math.min(MAX_TRAIN_SPEED, measured ?? worked!);

  const same = share?.train_number === train.number && share.run_date === runDate;
  const startKm = same ? share.start_km : km;
  const moved = (same && share.moved === 1) || (speed ?? 0) >= MOVING_SPEED || km - startKm > 2;
  const arrived = km >= plannedStops(train)[train.stops.length - 1].km - 1;

  await (arrived
    ? env.DB.prepare('DELETE FROM live_shares WHERE user_id = ?').bind(user.id)
    : env.DB.prepare(
        `INSERT INTO live_shares (user_id, train_number, run_date, start_km, km, moved, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET train_number = excluded.train_number, run_date = excluded.run_date,
           start_km = excluded.start_km, km = excluded.km, moved = excluded.moved, updated_at = excluded.updated_at`,
      ).bind(user.id, train.number, runDate, startKm, km, moved ? 1 : 0, seenAt)
  ).run();

  // Someone waiting at a station ahead, or left behind at one, must not pull the train to where they are
  const elsewhere = known !== null && sinceMin <= 30 && (km < known.km - 3 || (!moved && km > known.km + 3));
  if (!elsewhere) {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO live_trains (train_number, run_date, km, lat, lon, speed, delay_minutes, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(train_number, run_date) DO UPDATE SET km = excluded.km, lat = excluded.lat, lon = excluded.lon,
           speed = excluded.speed, delay_minutes = excluded.delay_minutes, seen_at = excluded.seen_at`,
      ).bind(train.number, runDate, km, lat, lon, speed, delay, seenAt),
      env.DB.prepare(
        `INSERT INTO train_track (train_number, run_date, at_minute, km, speed) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(train_number, run_date, at_minute) DO UPDATE SET km = excluded.km, speed = excluded.speed`,
      ).bind(train.number, runDate, Math.floor(runMinutes(runDate, nowMs)), km, speed),
    ]);
    if (sinceMin > 60) {
      ctx.waitUntil(
        tellFollowers(env, train, user.id, {
          title: `${train.nameBn} (${train.number}) এখন live`,
          body: delay > 4 ? `${delay} মিনিট দেরিতে চলছে।` : 'সময়মতো চলছে।',
        }),
      );
    }
  }
  return json({ arrived, km, delay, runDate });
}

async function handleStopSharing(user: PublicUser, env: Env): Promise<Response> {
  await env.DB.prepare('DELETE FROM live_shares WHERE user_id = ?').bind(user.id).run();
  return json({ ok: true });
}

async function handleFollow(user: PublicUser, train: TrainDefinition, request: Request, env: Env): Promise<Response> {
  const { on } = await readBody<{ on: boolean }>(request);
  await (on
    ? env.DB.prepare('INSERT OR IGNORE INTO train_follows (user_id, train_number, created_at) VALUES (?, ?, ?)').bind(
        user.id,
        train.number,
        new Date().toISOString(),
      )
    : env.DB.prepare('DELETE FROM train_follows WHERE user_id = ? AND train_number = ?').bind(user.id, train.number)
  ).run();
  return json({ following: Boolean(on) });
}

interface MessageRow {
  id: string;
  user_id: string;
  user_name: string;
  kind: TrainMessage['kind'];
  on_train: number;
  coach: string;
  text: string;
  reply_name: string | null;
  reply_text: string | null;
  options_json: string | null;
  created_at: string;
}

async function handleListMessages(user: PublicUser, train: TrainDefinition, env: Env): Promise<Response> {
  const { runDate } = await runOf(env, train);
  const [messages, votes] = await Promise.all([
    env.DB.prepare(
      `SELECT m.*, r.user_name AS reply_name, r.text AS reply_text
       FROM train_messages m LEFT JOIN train_messages r ON r.id = m.reply_to
       WHERE m.train_number = ? AND m.run_date = ? ORDER BY m.created_at DESC LIMIT ?`,
    )
      .bind(train.number, runDate, MESSAGES_SHOWN)
      .all<MessageRow>(),
    env.DB.prepare(
      `SELECT v.message_id, v.option_index, COUNT(*) AS n, MAX(v.user_id = ?) AS mine
       FROM train_votes v JOIN train_messages m ON m.id = v.message_id
       WHERE m.train_number = ? AND m.run_date = ? GROUP BY v.message_id, v.option_index`,
    )
      .bind(user.id, train.number, runDate)
      .all<{ message_id: string; option_index: number; n: number; mine: number }>(),
  ]);
  const list = messages.results.reverse().map((m): TrainMessage => {
    const cast = votes.results.filter((v) => v.message_id === m.id);
    return {
      id: m.id,
      kind: m.kind,
      userId: m.user_id,
      userName: m.user_name,
      onTrain: m.on_train === 1,
      coach: m.coach,
      text: m.text,
      replyTo: m.reply_name === null ? null : { userName: m.reply_name, text: (m.reply_text ?? '').slice(0, 80) },
      options: (JSON.parse(m.options_json ?? '[]') as string[]).map((text, i) => ({
        text,
        votes: cast.find((v) => v.option_index === i)?.n ?? 0,
      })),
      myVote: cast.find((v) => v.mine === 1)?.option_index ?? null,
      createdAt: m.created_at,
    };
  });
  return json({ runDate, messages: list });
}

const STATUS_TEXT: Record<TrainStatus, (station: string) => string> = {
  arrived: (station) => `${station} স্টেশনে এসেছে`,
  left: (station) => `${station} ছেড়ে গেছে`,
  halted: () => 'মাঝপথে থেমে আছে',
  crossing: () => 'ক্রসিংয়ের জন্য দাঁড়িয়েছে',
};

/** Members on the train can write this many messages a minute; enough for talk, too little for flooding. */
const MESSAGES_PER_MINUTE = 10;

async function handleCreateMessage(user: PublicUser, train: TrainDefinition, request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const body = await readBody<{ text: string; coach: string; replyTo: string; options: string[]; status: TrainStatus; stationId: string }>(request);
  const { runDate } = await runOf(env, train);
  const [share, recent] = await Promise.all([
    env.DB.prepare('SELECT 1 AS yes FROM live_shares WHERE user_id = ? AND train_number = ? AND run_date = ? AND updated_at >= ?')
      .bind(user.id, train.number, runDate, ago(SHARE_FRESH_MIN))
      .first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM train_messages WHERE user_id = ? AND train_number = ? AND run_date = ? AND created_at >= ?')
      .bind(user.id, train.number, runDate, ago(1))
      .first<{ n: number }>(),
  ]);
  if ((recent?.n ?? 0) >= MESSAGES_PER_MINUTE) return json({ error: 'TOO_MANY_MESSAGES' }, 429);

  let kind: TrainMessage['kind'] = 'text';
  let text = String(body.text ?? '').trim().slice(0, MAX_MESSAGE_CHARS);
  let options: string[] | null = null;
  if (body.status !== undefined) {
    if (!TRAIN_STATUSES.includes(body.status)) return invalid('Unknown status.');
    if (!share) return json({ error: 'NOT_ON_TRAIN' }, 403);
    const stop = train.stops.find((s) => s.stationId === body.stationId);
    if (!stop && (body.status === 'arrived' || body.status === 'left')) return invalid('A stop of this train is required.');
    kind = 'status';
    text = STATUS_TEXT[body.status](stop ? STATION_BY_ID[stop.stationId].nameBn.replace(/ \(.*\)/, '') : '');
  } else if (Array.isArray(body.options)) {
    kind = 'poll';
    options = [...new Set(body.options.map((o) => String(o).trim().slice(0, 60)).filter(Boolean))].slice(0, MAX_POLL_OPTIONS);
    if (options.length < 2) return invalid('A poll needs two different answers.');
  }
  if (!text) return invalid('A message is required.');
  const coach = String(body.coach ?? '').trim().toUpperCase().slice(0, 8);

  let replyTo: string | null = null;
  if (body.replyTo) {
    const target = await env.DB.prepare('SELECT id FROM train_messages WHERE id = ? AND train_number = ? AND run_date = ?')
      .bind(String(body.replyTo), train.number, runDate)
      .first<{ id: string }>();
    replyTo = target?.id ?? null;
  }

  // Followers hear about one status in five minutes, however many people tap
  const told =
    kind === 'status' &&
    (await env.DB.prepare("SELECT 1 AS yes FROM train_messages WHERE train_number = ? AND run_date = ? AND kind = 'status' AND created_at >= ?")
      .bind(train.number, runDate, ago(5))
      .first());

  const nowMs = Date.now();
  const expires = Math.max(nowMs, runEndMs(train, runDate)) + CHAT_KEPT_HOURS * 60 * MINUTE;
  await env.DB.prepare(
    `INSERT INTO train_messages (id, train_number, run_date, user_id, user_name, kind, on_train, coach, text, reply_to, options_json, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      crypto.randomUUID(),
      train.number,
      runDate,
      user.id,
      user.name,
      kind,
      share ? 1 : 0,
      coach,
      text,
      replyTo,
      options && JSON.stringify(options),
      new Date(nowMs).toISOString(),
      new Date(expires).toISOString(),
    )
    .run();
  if (kind === 'status' && !told) {
    ctx.waitUntil(tellFollowers(env, train, user.id, { title: `${train.nameBn} (${train.number})`, body: `${text}।` }));
  }
  return handleListMessages(user, train, env);
}

async function handleDeleteMessage(user: PublicUser, id: string, env: Env): Promise<Response> {
  const done = await env.DB.prepare('DELETE FROM train_messages WHERE id = ? AND (user_id = ? OR ? = 1)')
    .bind(id, user.id, user.role === 'admin' ? 1 : 0)
    .run();
  if (!done.meta.changes) return json({ error: 'NOT_FOUND' }, 404);
  return json({ ok: true });
}

async function handleVote(user: PublicUser, id: string, request: Request, env: Env): Promise<Response> {
  const { option } = await readBody<{ option: number | null }>(request);
  const poll = await env.DB.prepare("SELECT options_json FROM train_messages WHERE id = ? AND kind = 'poll'").bind(id).first<{ options_json: string }>();
  if (!poll) return json({ error: 'NOT_FOUND' }, 404);
  if (option === null) {
    await env.DB.prepare('DELETE FROM train_votes WHERE message_id = ? AND user_id = ?').bind(id, user.id).run();
    return json({ ok: true });
  }
  if (typeof option !== 'number' || !Number.isInteger(option) || option < 0 || option >= (JSON.parse(poll.options_json) as string[]).length) {
    return invalid('Unknown answer.');
  }
  await env.DB.prepare(
    `INSERT INTO train_votes (message_id, user_id, option_index) VALUES (?, ?, ?)
     ON CONFLICT(message_id, user_id) DO UPDATE SET option_index = excluded.option_index`,
  )
    .bind(id, user.id, option)
    .run();
  return json({ ok: true });
}

/** Everything under /api/live. Only approved members get this far. */
export async function handleLiveRoute(user: PublicUser, request: Request, path: string, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { method } = request;
  if (path === '/api/live' && method === 'GET') return handleList(env);
  if (path === '/api/live/share' && method === 'DELETE') return handleStopSharing(user, env);

  const message = path.match(/^\/api\/live\/messages\/([^/]+)(\/vote)?$/);
  if (message) {
    if (message[2] && method === 'PUT') return handleVote(user, message[1], request, env);
    if (!message[2] && method === 'DELETE') return handleDeleteMessage(user, message[1], env);
  }

  const parts = path.match(/^\/api\/live\/trains\/(\d+)(?:\/(day|position|follow|messages))?$/);
  const train = parts && TRAIN_BY_NUMBER[parts[1]];
  if (!parts || !train) return json({ error: 'NOT_FOUND' }, 404);
  switch (`${method} ${parts[2] ?? ''}`) {
    case 'GET ':
      return handleDetail(user, train, env);
    case 'GET day':
      return handleDay(train, new URL(request.url).searchParams.get('date'), env);
    case 'POST position':
      return handlePosition(user, train, request, env, ctx);
    case 'PUT follow':
      return handleFollow(user, train, request, env);
    case 'GET messages':
      return handleListMessages(user, train, env);
    case 'POST messages':
      return handleCreateMessage(user, train, request, env, ctx);
    default:
      return json({ error: 'NOT_FOUND' }, 404);
  }
}

/** Removes what the app promises not to keep. Runs with the cron. */
export async function cleanUpLive(env: Env, nowMs: number): Promise<void> {
  const oldRun = new Date(nowMs - TRACK_KEPT_DAYS * 1440 * MINUTE).toISOString().slice(0, 10);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM train_votes WHERE message_id IN (SELECT id FROM train_messages WHERE expires_at < ?)').bind(new Date(nowMs).toISOString()),
    env.DB.prepare('DELETE FROM train_messages WHERE expires_at < ?').bind(new Date(nowMs).toISOString()),
    env.DB.prepare('DELETE FROM train_track WHERE run_date < ?').bind(oldRun),
    env.DB.prepare('DELETE FROM live_trains WHERE run_date < ?').bind(oldRun),
    env.DB.prepare('DELETE FROM live_shares WHERE updated_at < ?').bind(new Date(nowMs - 60 * MINUTE).toISOString()),
  ]);
}
