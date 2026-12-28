import { buildOfficialPortalUrl } from '../../shared/booking-window';
import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../shared/br-data';
import type { SeatClassCode } from '../../shared/types';
import type { Env } from './env';

async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  portalUrl?: string,
): Promise<boolean> {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (portalUrl) {
    payload.reply_markup = {
      inline_keyboard: [[{ text: '🎫 Open Official e-Ticket', url: portalUrl }]],
    };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) console.error('Telegram alert failed with status', res.status);
    return res.ok;
  } catch {
    // The error text can contain the bot token URL, so it is not logged.
    console.error('Telegram alert failed: network error');
    return false;
  }
}

/**
 * Single Master Cron Dispatcher (runs every 5 min, uses only 1 of 5 Cloudflare Free Cron slots).
 * Sends time-based Ticket Drop Sniper reminders (T-15m and T-5m) via Telegram.
 * Note: Never scrapes or polls eticket.railway.gov.bd when LIVE_FEED_PROVIDER is disabled.
 */
export async function runMasterCron(env: Env, nowMs: number = Date.now()): Promise<void> {
  if (!env.TELEGRAM_BOT_TOKEN) return;

  const in16MinIso = new Date(nowMs + 16 * 60 * 1000).toISOString();
  const past10MinIso = new Date(nowMs - 10 * 60 * 1000).toISOString();

  const { results } = await env.DB.prepare(
    `SELECT w.*, u.telegram_chat_id
     FROM trip_watches w
     JOIN users u ON u.id = w.user_id
     WHERE w.status = 'active'
       AND w.notify_telegram = 1
       AND u.status = 'approved'
       AND u.telegram_chat_id IS NOT NULL
       AND w.opens_at_iso <= ?
       AND w.opens_at_iso >= ?
     LIMIT 30`,
  )
    .bind(in16MinIso, past10MinIso)
    .all();

  for (const row of results as Array<{
    id: string;
    train_number: string;
    from_station_id: string;
    to_station_id: string;
    journey_date: string;
    class_code: SeatClassCode;
    qty: number;
    opens_at_iso: string;
    last_alert_stage: string | null;
    telegram_chat_id: string;
  }>) {
    const minsLeft = Math.round((Date.parse(row.opens_at_iso) - nowMs) / 60000);
    const stage = minsLeft <= 5 ? 'T5' : 'T15';
    if (row.last_alert_stage === stage || row.last_alert_stage === 'T5') continue;

    const fromSt = STATION_BY_ID[row.from_station_id];
    const toSt = STATION_BY_ID[row.to_station_id];
    const train = TRAIN_BY_NUMBER[row.train_number];
    if (!fromSt || !toSt || !train) continue;

    const portalUrl = buildOfficialPortalUrl(fromSt, toSt, row.journey_date, row.class_code);
    const msg =
      `⏰ <b>RAR Rail Ticket Drop Alert!</b>\n` +
      `🚆 <b>${train.nameBn} (${train.number})</b>\n` +
      `📍 ${fromSt.nameBn} → ${toSt.nameBn}\n` +
      `📅 যাত্রা: ${row.journey_date} · ${row.qty}x ${row.class_code}\n` +
      (minsLeft > 0
        ? `⚡ টিকিট খুলছে প্রায় <b>${minsLeft} মিনিট</b> পর! নিচের বাটনে ক্লিক করে পোর্টালে প্রস্তুত থাকুন।`
        : `⚡ টিকিট বিক্রি <b>শুরু হয়ে গেছে</b>! এখনই নিচের বাটনে ক্লিক করে পোর্টালে যান।`);

    const sent = await sendTelegramMessage(env.TELEGRAM_BOT_TOKEN, row.telegram_chat_id, msg, portalUrl);
    // Leave the stage unchanged on failure so the next cron run retries.
    if (!sent) continue;
    await env.DB.prepare(
      `UPDATE trip_watches SET last_alert_stage = ?, status = CASE WHEN ? = 'T5' THEN 'notified' ELSE status END WHERE id = ?`,
    )
      .bind(stage, stage, row.id)
      .run();
  }
}
