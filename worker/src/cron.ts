import { buildOfficialPortalUrl } from '../../shared/booking-window';
import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../shared/br-data';
import type { SeatClassCode } from '../../shared/types';
import type { Env } from './env';
import { syncExtension } from './extension-sync';
import { notifyUser } from './notify';
import { loadTimetable, syncRailway } from './railway-sync';
import { cleanUpLive } from './routes/live';

const MINUTE = 60_000;

async function sendDropAlerts(env: Env, nowMs: number): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT w.*, u.telegram_chat_id, p.prefs_json
     FROM trip_watches w
     JOIN users u ON u.id = w.user_id
     LEFT JOIN notify_prefs p ON p.user_id = u.id
     WHERE w.status = 'active'
       AND w.notify_telegram = 1
       AND u.status = 'approved'
       AND (u.telegram_chat_id IS NOT NULL OR EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id = u.id))
       AND w.opens_at_iso <= ?
       AND w.opens_at_iso >= ?
       AND (w.last_alert_stage IS NULL OR (w.last_alert_stage = 'T15' AND w.opens_at_iso <= ?))
     ORDER BY w.opens_at_iso
     LIMIT 15`,
  )
    .bind(
      new Date(nowMs + 16 * MINUTE).toISOString(),
      new Date(nowMs - 10 * MINUTE).toISOString(),
      new Date(nowMs + 6 * MINUTE).toISOString(),
    )
    .all<{
      id: string;
      user_id: string;
      train_number: string;
      from_station_id: string;
      to_station_id: string;
      journey_date: string;
      class_code: SeatClassCode;
      qty: number;
      opens_at_iso: string;
      last_alert_stage: string | null;
      telegram_chat_id: string | null;
      prefs_json: string | null;
    }>();

  for (const row of results) {
    const minsLeft = Math.round((Date.parse(row.opens_at_iso) - nowMs) / MINUTE);
    const stage = minsLeft <= 5 ? 'T5' : 'T15';
    if (row.last_alert_stage === stage || row.last_alert_stage === 'T5') continue;

    const from = STATION_BY_ID[row.from_station_id];
    const to = STATION_BY_ID[row.to_station_id];
    const train = TRAIN_BY_NUMBER[row.train_number];
    if (!from || !to || !train) continue;

    const sent = await notifyUser(
      env,
      { id: row.user_id, telegram_chat_id: row.telegram_chat_id, prefs_json: row.prefs_json },
      stage === 'T5' ? 'drop5' : 'drop15',
      {
        title: minsLeft > 0 ? `টিকিট খুলছে প্রায় ${minsLeft} মিনিট পর` : 'টিকিট বিক্রি শুরু হয়ে গেছে',
        body:
          `${train.nameBn} (${train.number}) · ${from.nameBn} → ${to.nameBn}\n` +
          `যাত্রা ${row.journey_date} · ${row.qty} × ${row.class_code}\n` +
          (minsLeft > 0 ? 'পোর্টালে login করে তৈরি থাকুন।' : 'এখনই পোর্টালে যান।'),
        link: {
          label: 'অফিশিয়াল পোর্টাল খুলুন',
          url: buildOfficialPortalUrl(from, to, row.journey_date, row.class_code),
        },
        tag: `drop-${row.id}`,
      },
    );
    // Leave the stage unchanged on failure so the next cron run retries.
    if (!sent) continue;
    await env.DB.prepare(
      `UPDATE trip_watches SET last_alert_stage = ?, status = CASE WHEN ? = 'T5' THEN 'notified' ELSE status END WHERE id = ?`,
    )
      .bind(stage, stage, row.id)
      .run();
  }
}

async function sendArrivalAlarms(env: Env, nowMs: number): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT a.*, u.telegram_chat_id, p.prefs_json
     FROM arrival_alarms a
     JOIN users u ON u.id = a.user_id
     LEFT JOIN notify_prefs p ON p.user_id = u.id
     WHERE a.sent = 0 AND u.status = 'approved' AND a.due_at_iso <= ? AND a.arrives_at_iso >= ?
     LIMIT 10`,
  )
    // The cron runs every 5 minutes. Rounding forward sends an alarm early, never late.
    .bind(new Date(nowMs + 4 * MINUTE).toISOString(), new Date(nowMs).toISOString())
    .all<{
      id: string;
      user_id: string;
      train_number: string;
      to_station_id: string;
      arrives_at_iso: string;
      telegram_chat_id: string | null;
      prefs_json: string | null;
    }>();

  for (const row of results) {
    const station = STATION_BY_ID[row.to_station_id];
    const train = TRAIN_BY_NUMBER[row.train_number];
    if (!station || !train) continue;
    const minsLeft = Math.max(0, Math.round((Date.parse(row.arrives_at_iso) - nowMs) / MINUTE));
    const sent = await notifyUser(
      env,
      { id: row.user_id, telegram_chat_id: row.telegram_chat_id, prefs_json: row.prefs_json },
      'arrival',
      {
        title: `${station.nameBn} আসছে, নামার জন্য তৈরি হোন`,
        body: `${train.nameBn} (${train.number}) · সময়সূচিতে আর প্রায় ${minsLeft} মিনিট। ট্রেন দেরি করলে সময় বাড়বে।`,
        path: '/?page=vault',
        tag: `arrival-${row.id}`,
      },
    );
    if (sent) await env.DB.prepare('UPDATE arrival_alarms SET sent = 1 WHERE id = ?').bind(row.id).run();
  }
}

/**
 * Single Master Cron Dispatcher (runs every 5 min, uses only 1 of 5 Cloudflare Free Cron slots).
 * Sends ticket opening alerts (T-15m and T-5m) and destination alarms on Telegram and Web Push.
 * Then deletes expired live-train data and takes a newer browser extension from its repository, if there is one.
 * Last it compares a few trains with the official timetable and reads the railway's notices; see railway-sync.ts.
 * Seats and tickets on the official portal are never polled.
 */
export async function runMasterCron(env: Env, nowMs: number = Date.now()): Promise<void> {
  await loadTimetable(env);
  await sendDropAlerts(env, nowMs);
  await sendArrivalAlarms(env, nowMs);
  // Last, and never in the way of an alert
  await cleanUpLive(env, nowMs).catch((err) => console.error('Live clean-up:', err instanceof Error ? err.message : 'unknown'));
  await syncExtension(env).catch((err) => console.error('Extension sync:', err instanceof Error ? err.message : 'unknown'));
  await syncRailway(env, nowMs).catch((err) => console.error('Railway sync:', err instanceof Error ? err.message : 'unknown'));
}
