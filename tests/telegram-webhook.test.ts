import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeSessionCookie } from '../worker/src/auth';
import type { Env } from '../worker/src/env';
import { handleTelegramWebhook } from '../worker/src/routes/telegram';

async function sendCommand(text: string, member: Record<string, unknown> | null): Promise<string> {
  const spy = vi.fn(async (_url: string, _init: { body: string }) => new Response('{}'));
  vi.stubGlobal('fetch', spy);
  const DB = { prepare: () => ({ bind: () => ({ first: async () => member }) }) };
  const env = { DB, TELEGRAM_BOT_TOKEN: 'test-token', TELEGRAM_WEBHOOK_SECRET: 's' } as unknown as Env;
  const request = new Request('https://rail.freebangla.com/api/telegram/webhook', {
    method: 'POST',
    headers: { 'x-telegram-bot-api-secret-token': 's' },
    body: JSON.stringify({ message: { chat: { id: 123 }, text } }),
  });
  expect((await handleTelegramWebhook(request, env)).status).toBe(200);
  return JSON.parse(spy.mock.calls[0][1].body).text;
}

describe('Telegram webhook member gate', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('refuses train commands from a chat with no approved member', async () => {
    expect(await sendCommand('/board dhaka', null)).toContain('শুধু অনুমোদিত সদস্যদের জন্য');
  });

  it('answers an approved member', async () => {
    const member = { id: 'u1', status: 'approved', role: 'user', plan_tier: 'family_free' };
    expect(await sendCommand('/board dhaka', member)).toContain('স্টেশন বোর্ড');
  });

  it('refuses an approved member whose plan has expired', async () => {
    const member = { id: 'u1', status: 'approved', role: 'user', plan_tier: 'pro', plan_expires_at: '2020-01-01T00:00:00Z' };
    expect(await sendCommand('/board dhaka', member)).toContain('শুধু অনুমোদিত সদস্যদের জন্য');
  });
});

describe('Session cookie inside Telegram Web', () => {
  const cookieFor = (headers: Record<string, string>) =>
    makeSessionCookie('t', new Request('https://rail.freebangla.com/api/auth/login', { headers }));

  it('stays Lax normally and is partitioned only for the embedded client', () => {
    expect(cookieFor({})).toContain('SameSite=Lax');
    expect(cookieFor({ 'x-rar-embedded': '1' })).toContain('SameSite=None; Partitioned');
  });
});
