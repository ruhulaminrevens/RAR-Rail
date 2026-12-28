import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountInfo, ActivityEntry, MemberDetails } from '../shared/account';
import { fromBase64Url, hashPassword, toBase64Url } from '../worker/src/crypto';
import type { Env } from '../worker/src/env';
import worker from '../worker/src/index';
import { toBase32, totpCode } from '../worker/src/two-factor';
import { createTestDb } from './helpers/d1';

const PASSWORD = 'old-password';
const MINUTE = 60_000;

function fromBase32(text: string): Uint8Array {
  const bits = [...text].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Uint8Array.from(bits.match(/.{8}/g)!, (b) => parseInt(b, 2));
}

describe('Authenticator codes', () => {
  it('match the RFC 6238 test values', async () => {
    const secret = new TextEncoder().encode('12345678901234567890');
    expect(await totpCode(secret, Math.floor(59 / 30))).toBe('287082');
    expect(await totpCode(secret, Math.floor(1111111109 / 30))).toBe('081804');
    expect(await totpCode(secret, Math.floor(20000000000 / 30))).toBe('353130');
    expect(toBase32(secret)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  });
});

describe('Account security', () => {
  let db: ReturnType<typeof createTestDb>;
  let env: Env;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-28T10:00:00Z') });
    db = createTestDb();
    const hash = await hashPassword(PASSWORD);
    for (const [id, role] of [['boss', 'admin'], ['member', 'family']]) {
      db.addUser(id, { name: id, role });
      db.sql.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, id);
    }
    env = { DB: db.DB, SESSION_SECRET: 'test-secret' } as unknown as Env;
  });
  afterEach(() => vi.useRealTimers());

  const later = (ms: number) => vi.setSystemTime(Date.now() + ms);

  async function call<R>(cookie: string | null, method: string, path: string, body?: unknown) {
    const res = await worker.fetch(
      new Request(`https://x${path}`, {
        method,
        headers: cookie ? { cookie } : {},
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      env,
      {} as ExecutionContext,
    );
    return { status: res.status, data: (await res.json()) as R, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? null };
  }
  const login = (id: string, password = PASSWORD, code?: string) =>
    call<{ error?: string }>(null, 'POST', '/api/auth/login', { email: `${id}@example.com`, password, code });
  const signedIn = async (cookie: string | null) => (await call<{ user: unknown }>(cookie, 'GET', '/api/auth/me')).data.user !== null;

  async function turnOnTwoFactor(cookie: string | null) {
    const setup = await call<{ secret: string; uri: string }>(cookie, 'POST', '/api/account/2fa', { password: PASSWORD });
    const secret = fromBase32(setup.data.secret);
    const code = () => totpCode(secret, Math.floor(Date.now() / 30_000));
    const done = await call<{ recoveryCodes: string[] }>(cookie, 'PUT', '/api/account/2fa', { code: await code() });
    return { ...done, code };
  }

  it('changes the password only with the current one, and signs other devices out', async () => {
    const phone = (await login('member')).cookie;
    const laptop = (await login('member')).cookie;
    later(MINUTE);
    const change = (current: string, next: string) => call<{ error?: string }>(phone, 'POST', '/api/account/password', { current, next });

    expect((await change('wrong', 'a-new-password')).data.error).toBe('WRONG_PASSWORD');
    expect((await change(PASSWORD, 'short')).data.error).toBe('WEAK_PASSWORD');
    const done = await change(PASSWORD, 'a-new-password');
    expect(done.status).toBe(200);

    expect(await signedIn(laptop)).toBe(false);
    expect(await signedIn(phone)).toBe(false);
    expect(await signedIn(done.cookie)).toBe(true);
    expect((await login('member')).status).toBe(401);
    expect((await login('member', 'a-new-password')).status).toBe(200);
  });

  it('keeps sessions from before this version, and ends them too after a password change', async () => {
    const cookie = (await login('member')).cookie!;
    const [body] = decodeURIComponent(cookie.split('=')[1]).split('.');
    const { iat: _iat, ...old } = JSON.parse(new TextDecoder().decode(fromBase64Url(body)));
    const oldBody = toBase64Url(new TextEncoder().encode(JSON.stringify(old)));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('test-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signature = toBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(oldBody))));
    const oldCookie = `rar_rail_session=${oldBody}.${signature}`;
    expect(await signedIn(oldCookie)).toBe(true);
    later(MINUTE);
    await call(cookie, 'POST', '/api/account/password', { current: PASSWORD, next: 'a-new-password' });
    expect(await signedIn(oldCookie)).toBe(false);
  });

  it('asks for a code at sign-in once two-step is on, and takes each code once', async () => {
    const { cookie } = await login('member');
    expect((await call<{ error: string }>(cookie, 'POST', '/api/account/2fa', { password: 'wrong' })).data.error).toBe('WRONG_PASSWORD');
    const { status, data, code } = await turnOnTwoFactor(cookie);
    expect(status).toBe(200);
    expect(data.recoveryCodes).toHaveLength(8);

    later(MINUTE);
    expect((await login('member')).data.error).toBe('CODE_REQUIRED');
    expect((await login('member', 'wrong', await code())).data.error).toBe('INVALID_CREDENTIALS');
    expect((await login('member', PASSWORD, '000000')).data.error).toBe('INVALID_CODE');
    expect((await login('member', PASSWORD, await code())).status).toBe(200);
    expect((await login('member', PASSWORD, await code())).data.error).toBe('INVALID_CODE');

    const [recovery] = data.recoveryCodes;
    expect((await login('member', PASSWORD, recovery.toLowerCase())).status).toBe(200);
    expect((await login('member', PASSWORD, recovery)).data.error).toBe('INVALID_CODE');
    const info = await call<AccountInfo>(cookie, 'GET', '/api/account');
    expect(info.data).toMatchObject({ twoFactor: true, recoveryCodesLeft: 7 });
  });

  it('stays off until the first right code, and turns off only with a code', async () => {
    const { cookie } = await login('member');
    await call(cookie, 'POST', '/api/account/2fa', { password: PASSWORD });
    expect((await login('member')).status).toBe(200);

    const { code } = await turnOnTwoFactor(cookie);
    later(MINUTE);
    expect((await call(cookie, 'DELETE', '/api/account/2fa', { code: '123' })).status).toBe(403);
    expect((await call(cookie, 'DELETE', '/api/account/2fa', { code: await code() })).status).toBe(200);
    expect((await login('member')).status).toBe(200);
  });

  it('never stores the key as readable text', async () => {
    const { cookie } = await login('member');
    const setup = await call<{ secret: string }>(cookie, 'POST', '/api/account/2fa', { password: PASSWORD });
    const row = db.sql.prepare('SELECT totp_secret FROM user_security').get() as { totp_secret: string };
    expect(row.totp_secret).not.toContain(setup.data.secret);
    expect(row.totp_secret).not.toContain(toBase64Url(fromBase32(setup.data.secret)));
  });

  it('stops guessing after 5 wrong tries, also when they come together, and allows it again later', async () => {
    const { cookie } = await login('member');
    const { code } = await turnOnTwoFactor(cookie);
    later(MINUTE);
    const guesses = await Promise.all(Array.from({ length: 8 }, () => login('member', PASSWORD, '000000')));
    expect(guesses.filter((g) => g.status === 401)).toHaveLength(5);
    expect(guesses.filter((g) => g.status === 429)).toHaveLength(3);
    expect((await login('member', PASSWORD, await code())).status).toBe(429);
    later(16 * MINUTE);
    expect((await login('member', PASSWORD, await code())).status).toBe(200);
  });

  it('unlocks with the password of the signed-in member', async () => {
    const { cookie } = await login('member');
    expect((await call(cookie, 'POST', '/api/account/unlock', { password: 'nope' })).status).toBe(403);
    expect((await call(cookie, 'POST', '/api/account/unlock', { password: PASSWORD })).status).toBe(200);
    expect((await call(null, 'POST', '/api/account/unlock', { password: PASSWORD })).status).toBe(401);
  });

  it('saves a name and a small picture, and nothing else as a picture', async () => {
    const { cookie } = await login('member');
    const save = (body: unknown) => call(cookie, 'PATCH', '/api/account', body);
    const photo = 'data:image/jpeg;base64,/9j/4AAQ';
    expect((await save({ name: 'New Name', photo })).status).toBe(200);
    expect((await save({ name: ' ' })).status).toBe(422);
    for (const bad of ['https://example.com/a.jpg', 'data:image/svg+xml;base64,AAAA', `data:image/png;base64,${'A'.repeat(70_000)}`]) {
      expect((await save({ photo: bad })).status).toBe(422);
    }
    expect((await call<AccountInfo>(cookie, 'GET', '/api/account')).data.photo).toBe(photo);
    await save({ photo: null });
    expect((await call<AccountInfo>(cookie, 'GET', '/api/account')).data.photo).toBeNull();
  });

  it('lets only the admin reset a password or two-step sign-in, and writes it in the log', async () => {
    const boss = (await login('boss')).cookie;
    const member = (await login('member')).cookie;
    await turnOnTwoFactor(member);
    later(MINUTE);
    for (const path of ['/api/admin/users/boss/password', '/api/admin/users/boss/security']) {
      expect((await call(member, 'POST', path, { action: 'two_factor_off' })).status).toBe(403);
      expect((await call(boss, 'POST', path, { action: 'two_factor_off' })).status).toBe(400);
    }
    expect((await call(member, 'GET', '/api/admin/activity')).status).toBe(403);

    const before = await call<{ users: MemberDetails[] }>(boss, 'GET', '/api/admin/users');
    expect(before.data.users.find((u) => u.id === 'member')).toMatchObject({ twoFactor: true, pushDevices: 0, photo: null });
    expect(JSON.stringify(before.data)).not.toMatch(/password|totp/);

    const reset = await call<{ password: string }>(boss, 'POST', '/api/admin/users/member/password');
    expect(await signedIn(member)).toBe(false);
    expect((await login('member', reset.data.password)).data.error).toBe('CODE_REQUIRED');
    await call(boss, 'POST', '/api/admin/users/member/security', { action: 'two_factor_off' });
    const fresh = await login('member', reset.data.password);
    expect(fresh.status).toBe(200);
    later(MINUTE);
    await call(boss, 'POST', '/api/admin/users/member/security', { action: 'sign_out' });
    expect(await signedIn(fresh.cookie)).toBe(false);

    const log = await call<{ entries: ActivityEntry[]; more: boolean }>(boss, 'GET', '/api/admin/activity?limit=3');
    expect(log.data.more).toBe(true);
    expect(log.data.entries[0]).toMatchObject({ actor: 'boss', action: 'signed_out_everywhere', subject: 'member' });
    const next = await call<{ entries: ActivityEntry[] }>(boss, 'GET', `/api/admin/activity?limit=50&before=${log.data.entries[2].at}`);
    expect(next.data.entries.map((e) => e.action)).toContain('two_factor_on');
    expect(JSON.stringify([log.data, next.data])).not.toContain(reset.data.password);
  });

  it('keeps the alert limit when the admin only changes a name', async () => {
    const boss = (await login('boss')).cookie;
    db.sql.prepare("UPDATE users SET max_active_watches = 50 WHERE id = 'member'").run();
    const res = await call<{ user: MemberDetails }>(boss, 'PATCH', '/api/admin/users/member', { name: 'Renamed' });
    expect(res.data.user).toMatchObject({ name: 'Renamed', maxActiveWatches: 50 });
    const log = await call<{ entries: ActivityEntry[] }>(boss, 'GET', '/api/admin/activity');
    expect(log.data.entries[0]).toMatchObject({ action: 'member_changed', detail: 'name: member → Renamed' });
  });
});
