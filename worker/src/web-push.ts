import { fromBase64Url, toBase64Url } from './crypto';
import type { Env } from './env';

export interface PushSubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushMessage {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

interface VapidKeys {
  publicKey: string;
  privateJwk: JsonWebKey;
}

const encoder = new TextEncoder();
const VAPID_KEY_NAME = 'vapid';
const VAPID_KEY_PURPOSE = 'rar-rail vapid key v1';

/** The Worker posts to the stored address, so only the browser makers' own push services are accepted. */
export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return false;
  return (
    url.hostname === 'fcm.googleapis.com' ||
    url.hostname.endsWith('.push.services.mozilla.com') ||
    url.hostname.endsWith('.push.apple.com') ||
    url.hostname.endsWith('.notify.windows.com')
  );
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function hkdf(secret: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', secret as BufferSource, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

/** Encrypts one message for one browser: RFC 8291 key agreement with the RFC 8188 aes128gcm layout. */
export async function encryptPushPayload(sub: PushSubscriptionRow, payload: string): Promise<Uint8Array> {
  const clientPublic = fromBase64Url(sub.p256dh);
  const authSecret = fromBase64Url(sub.auth);
  const clientKey = await crypto.subtle.importKey(
    'raw',
    clientPublic as BufferSource,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const serverKeys = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const serverPublic = new Uint8Array((await crypto.subtle.exportKey('raw', serverKeys.publicKey)) as ArrayBuffer);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: clientKey } as unknown as SubtleCryptoDeriveKeyAlgorithm,
      serverKeys.privateKey,
      256,
    ),
  );

  const ikm = await hkdf(shared, authSecret, concat(encoder.encode('WebPush: info\0'), clientPublic, serverPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const contentKey = await hkdf(ikm, salt, encoder.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(ikm, salt, encoder.encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', contentKey as BufferSource, 'AES-GCM', false, ['encrypt']);
  // 0x02 marks the last (and only) record.
  const plaintext = concat(encoder.encode(payload), new Uint8Array([2]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, aesKey, plaintext as BufferSource),
  );

  const header = new Uint8Array(21);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = serverPublic.length;
  return concat(header, serverPublic, ciphertext);
}

/** A key for keeping one kind of secret in the database, derived from SESSION_SECRET. */
export async function deriveAesKey(env: Env, purpose: string): Promise<CryptoKey> {
  const secret = encoder.encode(env.SESSION_SECRET || 'dev-local-insecure-session-secret-change-in-prod');
  const raw = await hkdf(secret, new Uint8Array(32), encoder.encode(purpose), 32);
  return crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function readStoredKeys(env: Env): Promise<VapidKeys | null> {
  const row = await env.DB.prepare('SELECT public_value, encrypted_value FROM app_keys WHERE name = ?')
    .bind(VAPID_KEY_NAME)
    .first<{ public_value: string; encrypted_value: string }>();
  if (!row) return null;
  const [iv, data] = row.encrypted_value.split('.').map(fromBase64Url);
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      await deriveAesKey(env, VAPID_KEY_PURPOSE),
      data as BufferSource,
    );
    return { publicKey: row.public_value, privateJwk: JSON.parse(new TextDecoder().decode(plain)) as JsonWebKey };
  } catch {
    // SESSION_SECRET was changed. The old key is unreadable, so a new one replaces it and devices subscribe again.
    await env.DB.batch([
      env.DB.prepare('DELETE FROM app_keys WHERE name = ?').bind(VAPID_KEY_NAME),
      env.DB.prepare('DELETE FROM push_subscriptions'),
    ]);
    return null;
  }
}

/** The key pair is made on first use, so nobody has to create or paste a secret by hand. */
export async function getVapidKeys(env: Env): Promise<VapidKeys> {
  const stored = await readStoredKeys(env);
  if (stored) return stored;

  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const publicKey = toBase64Url(new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer));
  const jwk = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveAesKey(env, VAPID_KEY_PURPOSE), encoder.encode(jwk));
  await env.DB.prepare(
    'INSERT OR IGNORE INTO app_keys (name, public_value, encrypted_value, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(VAPID_KEY_NAME, publicKey, `${toBase64Url(iv)}.${toBase64Url(new Uint8Array(encrypted))}`, new Date().toISOString())
    .run();
  // Read back: when two requests race, both must use the row that won.
  const saved = await readStoredKeys(env);
  if (!saved) throw new Error('VAPID key could not be stored');
  return saved;
}

export async function makeVapidHeader(env: Env, keys: VapidKeys, endpoint: string, nowMs = Date.now()): Promise<string> {
  const part = (value: unknown) => toBase64Url(encoder.encode(JSON.stringify(value)));
  const body = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(nowMs / 1000) + 12 * 60 * 60,
    sub: env.APP_ORIGIN ?? 'https://rail.freebangla.com',
  })}`;
  const { kty, crv, x, y, d } = keys.privateJwk;
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
  ]);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(body));
  return `vapid t=${body}.${toBase64Url(new Uint8Array(signature))}, k=${keys.publicKey}`;
}

/** Sends to every device of one user. Devices the push service reports as gone are forgotten. */
export async function sendPushToUser(env: Env, userId: string, message: PushMessage): Promise<number> {
  const { results } = await env.DB.prepare(
    'SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 5',
  )
    .bind(userId)
    .all<PushSubscriptionRow>();
  if (results.length === 0) return 0;

  const keys = await getVapidKeys(env);
  let sent = 0;
  for (const sub of results) {
    try {
      const res = await fetch(sub.endpoint, {
        method: 'POST',
        headers: {
          authorization: await makeVapidHeader(env, keys, sub.endpoint),
          'content-encoding': 'aes128gcm',
          'content-type': 'application/octet-stream',
          ttl: '1800',
          urgency: 'high',
        },
        body: (await encryptPushPayload(sub, JSON.stringify(message))) as BodyInit,
      });
      if (res.ok) sent++;
      else if (res.status === 404 || res.status === 410) {
        await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(sub.endpoint).run();
      } else console.error('Push failed with status', res.status);
    } catch {
      console.error('Push failed: network or key error');
    }
  }
  return sent;
}
