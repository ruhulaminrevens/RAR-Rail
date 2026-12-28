import { parseNotifyPrefs, type NotifyEvent, type NotifyPrefs } from '../../shared/notify';
import type { Env } from './env';
import { sendPushToUser } from './web-push';

export interface Notification {
  title: string;
  body: string;
  /** Page inside the app that a tap opens, e.g. "/?page=board". */
  path?: string;
  /** Optional outside link, shown as a button in Telegram. */
  link?: { label: string; url: string };
  tag?: string;
}

export interface Recipient {
  id: string;
  telegram_chat_id: string | null;
  prefs_json?: string | null;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function sendTelegram(env: Env, chatId: string, note: Notification): Promise<boolean> {
  if (!env.TELEGRAM_BOT_TOKEN) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `<b>${escapeHtml(note.title)}</b>\n${escapeHtml(note.body)}`,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        ...(note.link ? { reply_markup: { inline_keyboard: [[{ text: note.link.label, url: note.link.url }]] } } : {}),
      }),
    });
    if (!res.ok) console.error('Telegram alert failed with status', res.status);
    return res.ok;
  } catch {
    // The error text can contain the bot token URL, so it is not logged.
    console.error('Telegram alert failed: network error');
    return false;
  }
}

/** Sends through every connected channel the person left on for this event. True when at least one accepted it. */
export async function notifyUser(env: Env, user: Recipient, event: NotifyEvent, note: Notification): Promise<boolean> {
  const wanted = parseNotifyPrefs(user.prefs_json)[event];
  let delivered = false;
  if (wanted.telegram && user.telegram_chat_id) {
    delivered = await sendTelegram(env, user.telegram_chat_id, note);
  }
  if (wanted.push) {
    try {
      const count = await sendPushToUser(env, user.id, {
        title: note.title,
        body: note.body,
        url: note.link?.url ?? note.path ?? '/',
        tag: note.tag,
      });
      delivered = delivered || count > 0;
    } catch (err) {
      // A push problem must not hide a Telegram message that already went out, or it would be sent twice.
      console.error('Push failed:', err instanceof Error ? err.message : 'unknown');
    }
  }
  return delivered;
}

/** One Worker call may make only a limited number of requests, so a broadcast stops at 15 people. */
const BROADCAST_LIMIT = 15;

export async function broadcast(
  env: Env,
  event: NotifyEvent,
  note: Notification,
  options: { exceptUserId?: string; familyOnly?: boolean } = {},
): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT u.id, u.telegram_chat_id, p.prefs_json
     FROM users u LEFT JOIN notify_prefs p ON p.user_id = u.id
     WHERE u.status = 'approved' AND u.id <> ?
       AND (? = 0 OR u.role IN ('admin', 'family'))
       AND (u.telegram_chat_id IS NOT NULL OR EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id = u.id))
     ORDER BY u.created_at LIMIT ?`,
  )
    .bind(options.exceptUserId ?? '', options.familyOnly ? 1 : 0, BROADCAST_LIMIT)
    .all<Recipient>();
  for (const user of results) await notifyUser(env, user, event, note);
}

export async function loadPrefs(env: Env, userId: string): Promise<NotifyPrefs> {
  const row = await env.DB.prepare('SELECT prefs_json FROM notify_prefs WHERE user_id = ?')
    .bind(userId)
    .first<{ prefs_json: string }>();
  return parseNotifyPrefs(row?.prefs_json);
}
