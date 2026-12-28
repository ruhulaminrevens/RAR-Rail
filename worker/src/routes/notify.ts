import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { addDaysToIsoDate } from '../../../shared/booking-window';
import { parseNotifyPrefs, type NotifySettings } from '../../../shared/notify';
import { getLegTimes } from '../../../shared/rail-facts';
import type { PublicUser } from '../../../shared/types';
import { json } from '../auth';
import { fromBase64Url } from '../crypto';
import type { Env } from '../env';
import { loadPrefs, sendTelegram } from '../notify';
import { getVapidKeys, isAllowedPushEndpoint, sendPushToUser } from '../web-push';

const MAX_DEVICES = 5;
const MAX_ALARMS = 20;

async function readBody<T>(request: Request): Promise<T | null> {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === 'object' ? (body as T) : null;
  } catch {
    return null;
  }
}

export async function handleGetNotify(user: PublicUser, env: Env): Promise<Response> {
  const [prefs, devices, keys] = await Promise.all([
    loadPrefs(env, user.id),
    env.DB.prepare('SELECT COUNT(*) AS total FROM push_subscriptions WHERE user_id = ?')
      .bind(user.id)
      .first<{ total: number }>(),
    getVapidKeys(env),
  ]);
  const settings: NotifySettings = {
    prefs,
    pushDevices: devices?.total ?? 0,
    telegramReady: Boolean(user.telegramChatId && env.TELEGRAM_BOT_TOKEN),
  };
  return json({ settings, vapidPublicKey: keys.publicKey });
}

export async function handleSaveNotifyPrefs(user: PublicUser, request: Request, env: Env): Promise<Response> {
  const body = await readBody<{ prefs?: unknown }>(request);
  if (!body?.prefs) return json({ error: 'INVALID_JSON' }, 400);
  const prefs = parseNotifyPrefs(body.prefs);
  await env.DB.prepare(
    `INSERT INTO notify_prefs (user_id, prefs_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET prefs_json = excluded.prefs_json, updated_at = excluded.updated_at`,
  )
    .bind(user.id, JSON.stringify(prefs), new Date().toISOString())
    .run();
  return json({ prefs });
}

export async function handleSubscribePush(user: PublicUser, request: Request, env: Env): Promise<Response> {
  const body = await readBody<{ endpoint?: string; keys?: { p256dh?: string; auth?: string } }>(request);
  const endpoint = String(body?.endpoint ?? '');
  const p256dh = String(body?.keys?.p256dh ?? '');
  const auth = String(body?.keys?.auth ?? '');
  let validKeys = false;
  try {
    validKeys = fromBase64Url(p256dh).length === 65 && fromBase64Url(auth).length === 16;
  } catch {
    // not base64url
  }
  if (!validKeys || endpoint.length > 1000 || !isAllowedPushEndpoint(endpoint)) {
    return json({ error: 'INVALID_SUBSCRIPTION', message: 'This browser gave an unusable notification address.' }, 422);
  }

  // A shared device belongs to whoever turned notifications on last.
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh,
         auth = excluded.auth, created_at = excluded.created_at`,
    ).bind(endpoint, user.id, p256dh, auth, new Date().toISOString()),
    env.DB.prepare(
      `DELETE FROM push_subscriptions WHERE user_id = ?1 AND endpoint NOT IN
         (SELECT endpoint FROM push_subscriptions WHERE user_id = ?1 ORDER BY created_at DESC LIMIT ${MAX_DEVICES})`,
    ).bind(user.id),
  ]);
  return json({ ok: true }, 201);
}

/** Open to any signed-in user, so a device can always be switched off, also after access has ended. */
export async function handleUnsubscribePush(user: PublicUser, request: Request, env: Env): Promise<Response> {
  const body = await readBody<{ endpoint?: string }>(request);
  await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?')
    .bind(String(body?.endpoint ?? ''), user.id)
    .run();
  return json({ ok: true });
}

export async function handleTestNotify(user: PublicUser, env: Env): Promise<Response> {
  const note = {
    title: 'RAR Rail পরীক্ষার বার্তা',
    body: 'এই বার্তা দেখলে বুঝবেন এলার্ট ঠিকমতো আসবে।',
  };
  const telegram = user.telegramChatId ? await sendTelegram(env, user.telegramChatId, note) : false;
  const push = await sendPushToUser(env, user.id, { ...note, url: '/?page=settings', tag: 'test' });
  return json({ telegram, push });
}

/** Only train, station and time reach the server; coach, seat and PNR stay on the phone. */
export async function handleCreateAlarm(user: PublicUser, request: Request, env: Env): Promise<Response> {
  const body = await readBody<{
    id?: string;
    trainNumber?: string;
    fromStationId?: string;
    toStationId?: string;
    journeyDate?: string;
    minutesBefore?: number;
  }>(request);
  const train = TRAIN_BY_NUMBER[String(body?.trainNumber ?? '')];
  const to = STATION_BY_ID[String(body?.toStationId ?? '')];
  const date = String(body?.journeyDate ?? '');
  const leg = train && to ? getLegTimes(train, String(body?.fromStationId ?? ''), to.id) : null;
  const id = String(body?.id ?? '');
  if (!leg || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-9a-f-]{36}$/.test(id)) {
    return json({ error: 'VALIDATION_ERROR', message: 'Valid train, stations and date required.' }, 422);
  }
  const minutesBefore = Math.max(5, Math.min(90, Math.floor(Number(body?.minutesBefore) || 15)));
  const arrivalDate = leg.overnight ? addDaysToIsoDate(date, 1) : date;
  const arrivesAt = Date.parse(`${arrivalDate}T${leg.arrival}:00+06:00`);
  const dueAt = arrivesAt - minutesBefore * 60_000;
  if (!Number.isFinite(dueAt) || dueAt <= Date.now()) return json({ ok: true, scheduled: false });

  const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM arrival_alarms WHERE user_id = ? AND sent = 0')
    .bind(user.id)
    .first<{ total: number }>();
  if ((count?.total ?? 0) >= MAX_ALARMS) return json({ error: 'ALARM_LIMIT', message: 'Too many alarms.' }, 429);

  await env.DB.prepare(
    `INSERT OR IGNORE INTO arrival_alarms (id, user_id, train_number, to_station_id, arrives_at_iso, due_at_iso, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, user.id, train.number, to.id, new Date(arrivesAt).toISOString(), new Date(dueAt).toISOString(), new Date().toISOString())
    .run();
  return json({ ok: true, scheduled: true }, 201);
}

export async function handleDeleteAlarm(user: PublicUser, alarmId: string, env: Env): Promise<Response> {
  await env.DB.prepare('DELETE FROM arrival_alarms WHERE id = ? AND user_id = ?').bind(alarmId, user.id).run();
  return json({ ok: true });
}
