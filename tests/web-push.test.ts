import { createPublicKey, verify } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PublicUser } from '../shared/types';
import type { Env } from '../worker/src/env';
import { handleCreateAlarm, handleSubscribePush } from '../worker/src/routes/notify';
import { encryptPushPayload, getVapidKeys, isAllowedPushEndpoint, makeVapidHeader } from '../worker/src/web-push';
import { createTestDb } from './helpers/d1';
import { createPushClient } from './helpers/push-client';

const user = { id: 'u1' } as PublicUser;
const post = (body: unknown) =>
  new Request('https://rail.freebangla.com/api', { method: 'POST', body: JSON.stringify(body) });

afterEach(() => vi.useRealTimers());

describe('Web Push', () => {
  it('encrypts a Bangla message that the browser side can read', async () => {
    const client = createPushClient();
    const data = await encryptPushPayload({ endpoint: client.endpoint, ...client.keys }, 'টিকিট খুলছে');
    expect(client.decrypt(data)).toBe('টিকিট খুলছে');
  });

  it('keeps one server key and signs a valid VAPID token with it', async () => {
    const { DB, sql } = createTestDb();
    const env = { DB, SESSION_SECRET: 's1' } as unknown as Env;
    const keys = await getVapidKeys(env);
    expect((await getVapidKeys(env)).publicKey).toBe(keys.publicKey);
    expect(JSON.stringify(sql.prepare('SELECT * FROM app_keys').all())).not.toContain(keys.privateJwk.d);

    const header = await makeVapidHeader(env, keys, 'https://fcm.googleapis.com/fcm/send/x');
    const token = header.match(/t=([^,]+)/)![1];
    const [head, claims, signature] = token.split('.');
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toMatchObject({
      aud: 'https://fcm.googleapis.com',
      sub: 'https://rail.freebangla.com',
    });
    const { kty, crv, x, y } = keys.privateJwk;
    const key = createPublicKey({ key: { kty, crv, x, y } as never, format: 'jwk' });
    const ok = verify(
      'sha256',
      Buffer.from(`${head}.${claims}`),
      { key, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    );
    expect(ok).toBe(true);
  });

  it('makes a new key when SESSION_SECRET changes', async () => {
    const { DB } = createTestDb();
    const first = await getVapidKeys({ DB, SESSION_SECRET: 's1' } as unknown as Env);
    const second = await getVapidKeys({ DB, SESSION_SECRET: 's2' } as unknown as Env);
    expect(second.publicKey).not.toBe(first.publicKey);
  });

  it('accepts only the browser makers push services', () => {
    expect(isAllowedPushEndpoint('https://web.push.apple.com/abc')).toBe(true);
    expect(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/a')).toBe(true);
    expect(isAllowedPushEndpoint('https://evil.example.com/fcm.googleapis.com')).toBe(false);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com.evil.com/x')).toBe(false);
    expect(isAllowedPushEndpoint('http://fcm.googleapis.com/x')).toBe(false);
  });

  it('stores a device, moves it to the last user and keeps five at most', async () => {
    const db = createTestDb();
    db.addUser('u1');
    db.addUser('u2');
    const env = { DB: db.DB } as unknown as Env;
    const client = createPushClient();
    expect((await handleSubscribePush(user, post({ endpoint: client.endpoint, keys: client.keys }), env)).status).toBe(201);
    await handleSubscribePush({ id: 'u2' } as PublicUser, post({ endpoint: client.endpoint, keys: client.keys }), env);
    expect(db.sql.prepare('SELECT user_id FROM push_subscriptions').all()).toMatchObject([{ user_id: 'u2' }]);

    vi.useFakeTimers();
    for (let i = 0; i < 7; i++) {
      vi.advanceTimersByTime(1000);
      await handleSubscribePush(user, post({ endpoint: `${client.endpoint}-${i}`, keys: client.keys }), env);
    }
    expect(db.sql.prepare("SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = 'u1'").get()).toMatchObject({ n: 5 });
    expect((await handleSubscribePush(user, post({ endpoint: 'https://evil.example.com', keys: client.keys }), env)).status).toBe(422);
  });
});

describe('Destination alarm time', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const create = async (body: object) => {
    vi.useFakeTimers({ now: Date.parse('2026-12-28T00:00:00Z') });
    const db = createTestDb();
    db.addUser('u1');
    const res = await handleCreateAlarm(user, post({ id, ...body }), { DB: db.DB } as unknown as Env);
    return { status: res.status, row: db.sql.prepare('SELECT * FROM arrival_alarms').get() };
  };

  it('counts back from arrival in Bangladesh time', async () => {
    const r = await create({ trainNumber: '705', fromStationId: 'dhaka', toStationId: 'santahar', journeyDate: '2027-01-08', minutesBefore: 20 });
    expect(r.row).toMatchObject({ arrives_at_iso: '2027-01-08T10:00:00.000Z', due_at_iso: '2027-01-08T09:40:00.000Z' });
  });

  it('uses the next day for a train that arrives after midnight', async () => {
    const r = await create({ trainNumber: '757', fromStationId: 'dhaka', toStationId: 'santahar', journeyDate: '2027-01-08', minutesBefore: 15 });
    expect(r.row).toMatchObject({ arrives_at_iso: '2027-01-08T19:55:00.000Z' });
  });

  it('rejects a route the train does not run', async () => {
    const r = await create({ trainNumber: '705', fromStationId: 'santahar', toStationId: 'dhaka', journeyDate: '2027-01-08' });
    expect(r.status).toBe(422);
  });
});
