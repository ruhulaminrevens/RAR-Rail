import { buildTelegramCommandReply } from '../../../shared/telegram-commands';
import { isPlanActive, json, mapDbUser } from '../auth';
import type { Env } from '../env';

export async function handleTelegramWebhook(request: Request, env: Env): Promise<Response> {
  if (!env.TELEGRAM_BOT_TOKEN) {
    return json({ error: 'TELEGRAM_NOT_CONFIGURED' }, 503);
  }

  if (env.TELEGRAM_WEBHOOK_SECRET) {
    const headerSecret = request.headers.get('x-telegram-bot-api-secret-token') ?? '';
    if (headerSecret !== env.TELEGRAM_WEBHOOK_SECRET) {
      return json({ error: 'INVALID_WEBHOOK_SECRET' }, 401);
    }
  }

  let update: {
    message?: {
      chat?: { id?: number | string };
      text?: string;
    };
  };
  try {
    update = (await request.json()) as typeof update;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const chatId = update.message?.chat?.id ? String(update.message.chat.id) : null;
  const text = update.message?.text?.trim();
  if (!chatId || !text) {
    return json({ ok: true, ignored: true });
  }

  const row = await env.DB.prepare(
    `SELECT * FROM users WHERE telegram_chat_id = ? AND status = 'approved' LIMIT 1`,
  )
    .bind(chatId)
    .first<Parameters<typeof mapDbUser>[0]>();

  const reply = buildTelegramCommandReply(
    text,
    chatId,
    env.APP_ORIGIN ?? 'https://rail.freebangla.com',
    new Date(),
    row ? isPlanActive(mapDbUser(row)) : false,
  );

  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: reply.text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...(reply.replyMarkup ? { reply_markup: reply.replyMarkup } : {}),
    }),
  });

  return json({ ok: true });
}
