import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  verifyTelegramInitData,
} from '../worker/src/crypto';

describe('Worker Web Crypto Auth & Telegram Mini App HMAC', () => {
  it('hashes and verifies passwords with unique random salts', async () => {
    const h1 = await hashPassword('StrongPass#2027');
    const h2 = await hashPassword('StrongPass#2027');
    expect(h1).not.toBe(h2);
    expect(await verifyPassword('StrongPass#2027', h1)).toBe(true);
    expect(await verifyPassword('WrongPass#2027', h1)).toBe(false);
  });

  it('signs and verifies session tokens and rejects tampering or expiry', async () => {
    const secret = 'test-secret-key-32-bytes-minimum-ok';
    const token = await signSessionToken('user-123', secret, 3600);
    const payload = await verifySessionToken(token, secret);
    expect(payload?.sub).toBe('user-123');

    // Tampered token must fail
    const tampered = token.slice(0, -2) + 'xx';
    expect(await verifySessionToken(tampered, secret)).toBeNull();

    // Expired token must fail
    const expired = await signSessionToken('user-123', secret, -10);
    expect(await verifySessionToken(expired, secret)).toBeNull();
  });

  it('verifies valid Telegram WebApp initData HMAC signature', async () => {
    const botToken = '123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11';
    const userObj = JSON.stringify({ id: 987654321, first_name: 'Ruhul', username: 'ruhul' });
    const authDate = '1798390000';
    const nowMs = Number(authDate) * 1000 + 60_000;
    const dataCheckString = `auth_date=${authDate}\nuser=${userObj}`;

    const enc = new TextEncoder();
    const key1 = await crypto.subtle.importKey('raw', enc.encode('WebAppData'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const secretKey = new Uint8Array(await crypto.subtle.sign('HMAC', key1, enc.encode(botToken)));
    const key2 = await crypto.subtle.importKey('raw', secretKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key2, enc.encode(dataCheckString)));
    const hexHash = Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');

    const initData = new URLSearchParams({ auth_date: authDate, user: userObj, hash: hexHash }).toString();
    const verified = await verifyTelegramInitData(initData, botToken, nowMs);
    expect(verified?.telegramUserId).toBe('987654321');
    expect(verified?.firstName).toBe('Ruhul');

    // Wrong bot token must reject
    expect(await verifyTelegramInitData(initData, 'wrong-token', nowMs)).toBeNull();
    // Login data older than a day must reject
    expect(await verifyTelegramInitData(initData, botToken, nowMs + 24 * 60 * 60 * 1000)).toBeNull();
  });
});
