import { fromBase64Url, toBase64Url } from './crypto';
import type { Env } from './env';
import { deriveAesKey } from './web-push';

/** Codes of an authenticator app: RFC 6238 with the settings every such app uses (SHA-1, 6 digits, 30 seconds). */
const STEP_SECONDS = 30;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const KEY_PURPOSE = 'rar-rail two-factor key v1';
const RECOVERY_CODES = 8;
const MAX_TRIES = 5;
const TRY_WINDOW_SECONDS = 15 * 60;

const encoder = new TextEncoder();
const nowSeconds = () => Math.floor(Date.now() / 1000);

export function toBase32(bytes: Uint8Array): string {
  let out = '';
  let bits = 0;
  let value = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  return bits > 0 ? out + BASE32[(value << (5 - bits)) & 31] : out;
}

export async function totpCode(secret: Uint8Array, step: number): Promise<string> {
  const counter = new Uint8Array(8);
  new DataView(counter.buffer).setBigUint64(0, BigInt(step));
  const key = await crypto.subtle.importKey('raw', secret as BufferSource, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const mac = new DataView(await crypto.subtle.sign('HMAC', key, counter));
  const offset = mac.getUint8(19) & 15;
  return String((mac.getUint32(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function sha256(text: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))));
}

interface SecurityRow {
  totp_secret: string | null;
  totp_enabled_at: string | null;
}

const readRow = (env: Env, userId: string) =>
  env.DB.prepare('SELECT totp_secret, totp_enabled_at FROM user_security WHERE user_id = ?').bind(userId).first<SecurityRow>();

export async function hasTwoFactor(env: Env, userId: string): Promise<boolean> {
  return Boolean((await readRow(env, userId))?.totp_enabled_at);
}

/**
 * Counts a guess before it is checked, so guesses sent at the same moment are limited too.
 * Returns false after 5 wrong ones in 15 minutes.
 */
export async function takeTry(env: Env, userId: string): Promise<boolean> {
  const now = nowSeconds();
  const windowStart = now - TRY_WINDOW_SECONDS;
  await env.DB.prepare('INSERT OR IGNORE INTO user_security (user_id) VALUES (?)').bind(userId).run();
  const res = await env.DB.prepare(
    `UPDATE user_security
     SET tries = CASE WHEN tries_from <= ? THEN 1 ELSE tries + 1 END,
         tries_from = CASE WHEN tries_from <= ? THEN ? ELSE tries_from END
     WHERE user_id = ? AND (tries < ? OR tries_from <= ?)`,
  )
    .bind(windowStart, windowStart, now, userId, MAX_TRIES, windowStart)
    .run();
  return res.meta.changes > 0;
}

export async function clearTries(env: Env, userId: string): Promise<void> {
  await env.DB.prepare('UPDATE user_security SET tries = 0, tries_from = 0 WHERE user_id = ?').bind(userId).run();
}

/** Makes a new key that waits for its first correct code. */
export async function startSetup(env: Env, userId: string, email: string): Promise<{ secret: string; uri: string }> {
  const secret = crypto.getRandomValues(new Uint8Array(20));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveAesKey(env, KEY_PURPOSE), secret);
  await env.DB.prepare(
    `INSERT INTO user_security (user_id, totp_secret) VALUES (?, ?)
     ON CONFLICT(user_id) DO UPDATE SET totp_secret = excluded.totp_secret, totp_step = 0 WHERE totp_enabled_at IS NULL`,
  )
    .bind(userId, `${toBase64Url(iv)}.${toBase64Url(new Uint8Array(encrypted))}`)
    .run();
  const text = toBase32(secret);
  return { secret: text, uri: `otpauth://totp/${encodeURIComponent(`RAR Rail:${email}`)}?secret=${text}&issuer=RAR%20Rail` };
}

async function useTotp(env: Env, userId: string, stored: string, code: string): Promise<boolean> {
  let secret: Uint8Array;
  try {
    const [iv, data] = stored.split('.').map(fromBase64Url);
    secret = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await deriveAesKey(env, KEY_PURPOSE), data as BufferSource),
    );
  } catch {
    // SESSION_SECRET was changed: only recovery codes or the admin can help now
    return false;
  }
  const current = Math.floor(nowSeconds() / STEP_SECONDS);
  // One step either way, for a phone whose clock is a little off
  for (const step of [current, current - 1, current + 1]) {
    if ((await totpCode(secret, step)) !== code) continue;
    const res = await env.DB.prepare('UPDATE user_security SET totp_step = ? WHERE user_id = ? AND totp_step < ?').bind(step, userId, step).run();
    return res.meta.changes > 0;
  }
  return false;
}

/** Accepts the code of the app, or a recovery code. Either works once. */
export async function useCode(env: Env, userId: string, input: string): Promise<boolean> {
  const row = await readRow(env, userId);
  if (!row?.totp_secret) return false;
  const code = input.replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{6}$/.test(code)) return useTotp(env, userId, row.totp_secret, code);
  if (!row.totp_enabled_at) return false;
  const res = await env.DB.prepare('DELETE FROM recovery_codes WHERE user_id = ? AND code_hash = ?').bind(userId, await sha256(code)).run();
  return res.meta.changes > 0;
}

/** Turns it on and returns the recovery codes, which are never shown again. */
export async function finishSetup(env: Env, userId: string): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_CODES }, () => toBase32(crypto.getRandomValues(new Uint8Array(10))).slice(0, 10));
  const hashes = await Promise.all(codes.map(sha256));
  await env.DB.batch([
    env.DB.prepare('UPDATE user_security SET totp_enabled_at = ? WHERE user_id = ?').bind(new Date().toISOString(), userId),
    env.DB.prepare('DELETE FROM recovery_codes WHERE user_id = ?').bind(userId),
    ...hashes.map((hash) => env.DB.prepare('INSERT INTO recovery_codes (user_id, code_hash) VALUES (?, ?)').bind(userId, hash)),
  ]);
  return codes.map((code) => `${code.slice(0, 5)}-${code.slice(5)}`);
}

export async function turnOff(env: Env, userId: string): Promise<void> {
  await env.DB.batch([
    env.DB.prepare('UPDATE user_security SET totp_secret = NULL, totp_enabled_at = NULL, totp_step = 0 WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM recovery_codes WHERE user_id = ?').bind(userId),
  ]);
}

/** Ends every session made before now. */
export async function endSessions(env: Env, userId: string): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO user_security (user_id, sessions_from) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET sessions_from = excluded.sessions_from',
  )
    .bind(userId, nowSeconds())
    .run();
}
