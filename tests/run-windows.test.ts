import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runStatus, type RunWindow } from '../shared/run-windows';
import { signSessionToken } from '../worker/src/crypto';
import type { Env } from '../worker/src/env';
import worker from '../worker/src/index';
import { createTestDb } from './helpers/d1';

const SECRET = 'test-secret';
const TRIP = { from: 'Dhaka', to: "Cox's Bazar", date: '2027-01-07', className: 'SNIGDHA' };
const item = (number: number, slotId = `slot${number}`) => ({ number, slotId, trip: TRIP, settings: { train: '816', count: 3 } });

describe('Runs in the railway windows', () => {
  let db: ReturnType<typeof createTestDb>;
  let env: Env;
  let background: Promise<unknown>[];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-28T18:30:00Z') });
    db = createTestDb();
    db.addUser('ruhul', { name: 'Ruhul', role: 'admin', chat: '42' });
    db.addUser('other');
    env = { DB: db.DB, SESSION_SECRET: SECRET, TELEGRAM_BOT_TOKEN: 'bot' } as unknown as Env;
    background = [];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const later = (ms: number) => vi.setSystemTime(Date.now() + ms);

  async function call(path: string, method: string, body?: unknown, user?: string) {
    const headers: Record<string, string> = user ? { cookie: `rar_rail_session=${await signSessionToken(user, SECRET)}` } : {};
    const res = await worker.fetch(
      new Request(`https://x${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }),
      env,
      { waitUntil: (p: Promise<unknown>) => background.push(p) } as unknown as ExecutionContext,
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, cors: res.headers.get('access-control-allow-origin'), data: (await res.json()) as any };
  }
  const app = (path: string, method = 'GET', body?: unknown, user = 'ruhul') => call(`/api/windows${path}`, method, body, user);
  const ext = (path: string, body: unknown) => call(`/api/window/${path}`, 'POST', body);
  const state = (more = {}) => ({ phase: 'ready', busy: false, error: false, visible: true, message: '', run: null, held: null, ...more });

  async function linked(number: number, user = 'ruhul'): Promise<string> {
    const { code } = (await app('', 'POST', { number }, user)).data;
    return (await ext('link', { code, confirm: true })).data.token;
  }

  it('links a window with a code that works once, after showing whose app it is', async () => {
    const { code } = (await app('', 'POST', { number: 1 })).data;
    const asked = await ext('link', { code });
    expect(asked).toMatchObject({ status: 200, cors: '*', data: { number: 1, owner: 'Ruhul' } });
    expect(asked.data.token).toBeUndefined();
    expect((await app('')).data.windows[0].linked).toBe(false);

    const token = (await ext('link', { code, confirm: true })).data.token;
    expect(token).toHaveLength(43);
    expect((await ext('link', { code, confirm: true })).status).toBe(404);
    expect(JSON.stringify(db.sql.prepare('SELECT * FROM run_windows').all())).not.toContain(token);

    const old = (await app('', 'POST', { number: 2 })).data.code;
    later(31 * 60_000);
    expect((await ext('link', { code: old })).status).toBe(404);
  });

  it('gives a Run to one tab once, and only while it is fresh', async () => {
    const token = await linked(1);
    await ext('sync', { token, version: '0.12.0', state: state() });
    const sent = (await app('/run', 'POST', { items: [item(1)], releaseAt: null })).data.windows[0];
    expect(runStatus(sent, 'slot1')).toBe('sending');

    const { command } = (await ext('sync', { token, state: state() })).data;
    expect(command).toMatchObject({ trip: TRIP, settings: { train: '816' }, place: [0, 1], releaseAt: null });
    expect((await ext('take', { token, id: command.id })).data.taken).toBe(true);
    expect((await ext('take', { token, id: command.id })).data.taken).toBe(false);
    expect((await ext('sync', { token, state: state() })).data.command).toBeNull();

    await app('/run', 'POST', { items: [item(1)], releaseAt: null });
    later(61_000);
    const stale = (await ext('sync', { token, state: state() })).data;
    expect(stale.command).toBeNull();
    expect(runStatus((await app('')).data.windows[0], 'slot1')).toBe('missed');
  });

  it('keeps a Run for later until the tickets open', async () => {
    const token = await linked(1);
    const releaseAt = Date.now() + 7 * 3600_000;
    expect((await app('/run', 'POST', { items: [item(1)], releaseAt: Date.now() + 25 * 3600_000 })).status).toBe(422);
    await app('/run', 'POST', { items: [item(1)], releaseAt });
    later(6 * 3600_000);
    expect((await ext('sync', { token, state: state({ phase: 'armed' }) })).data.command.releaseAt).toBe(releaseAt);
    expect(runStatus((await app('')).data.windows[0], 'slot1')).toBe('waiting');
    await app('/stop', 'POST', {});
    expect((await ext('sync', { token, state: state() })).data).toMatchObject({ command: null, stop: null });
  });

  it('follows a Run to held seats, tells the owner once and can stop it', async () => {
    const telegram = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', telegram);
    const token = await linked(2);
    await app('/run', 'POST', { items: [item(2)], releaseAt: null });
    const { id } = (await ext('sync', { token, state: state() })).data.command;
    await ext('take', { token, id });
    const status = async () => runStatus((await app('')).data.windows[0], 'slot2');
    await ext('sync', { token, state: state({ phase: 'coach_scan', busy: true, run: id }) });
    expect(await status()).toBe('running');
    expect(runStatus((await app('')).data.windows[0], 'another-plan')).toBe('other');

    await app('/stop', 'POST', {});
    const { stop } = (await ext('sync', { token, state: state({ phase: 'coach_scan', busy: true, run: id }) })).data;
    expect((await ext('take', { token, id: stop })).data.taken).toBe(true);
    expect((await ext('sync', { token, state: state({ phase: 'cancelled', run: id }) })).data.stop).toBeNull();
    expect(await status()).toBe('stopped');

    const held = { coach: 'GHA', seats: ['GHA-51', 'GHA-52', '<b>'] };
    for (let i = 0; i < 2; i++) await ext('sync', { token, state: state({ phase: 'checkout_observed', run: id, held }) });
    await Promise.all(background);
    expect(telegram).toHaveBeenCalledTimes(1);
    expect((await app('')).data.windows[0].held).toEqual({ coach: 'GHA', seats: ['GHA-51', 'GHA-52'] });
    // The seats stay on the list after the window has moved on to the payment site
    later(10 * 60_000);
    expect(await status()).toBe('held');
  });

  it('shows a closed window, and answers sooner while the owner looks', async () => {
    const token = await linked(1);
    expect((await ext('sync', { token, state: state() })).data.next).toBe(2000);
    later(10 * 60_000);
    expect((await app('')).data.windows[0].online).toBe(false);
    later(60_000);
    expect((await ext('sync', { token, state: state() })).data.next).toBe(20_000);
    later(25_000);
    expect(runStatus((await app('')).data.windows[0], 'slot1')).toBe('ready');
  });

  it('keeps members apart and shuts out a blocked owner and an unlinked window', async () => {
    const token = await linked(1);
    expect((await app('', 'GET', undefined, 'other')).data.windows).toEqual([]);
    await app('/run', 'POST', { items: [item(1)], releaseAt: null }, 'other');
    await app('/1', 'DELETE', undefined, 'other');
    expect((await ext('sync', { token, state: state() })).data.command).toBeNull();
    expect((await call('/api/windows', 'GET')).status).toBe(401);

    db.sql.prepare("UPDATE users SET status = 'suspended' WHERE id = 'ruhul'").run();
    expect((await ext('sync', { token, state: state() })).status).toBe(403);
    db.sql.prepare("UPDATE users SET status = 'approved' WHERE id = 'ruhul'").run();
    await app('/1', 'DELETE');
    expect((await ext('sync', { token, state: state() })).status).toBe(401);
  });

  it('refuses broken requests', async () => {
    for (const body of [{ items: [] }, { items: [item(1), item(1)] }, { items: [1, 2, 3, 4, 5].map((n) => item(n)) }, { items: [{ number: 1 }] }]) {
      expect((await app('/run', 'POST', { releaseAt: null, ...body })).status).toBe(422);
    }
    expect((await app('', 'POST', { number: 0 })).status).toBe(422);
    expect((await ext('sync', null)).status).toBe(400);
    expect((await ext('sync', { token: 'x' })).status).toBe(401);
  });

  it('reads the status of a window that nobody started from the app', () => {
    const win = { number: 1, linked: true, online: true, version: '0.12.0', state: state({ phase: 'needs_user' }), command: null, held: null } as RunWindow;
    expect(runStatus(win, 's')).toBe('user');
    expect(runStatus({ ...win, state: state({ busy: true }) }, 's')).toBe('other');
    expect(runStatus(undefined, 's')).toBe('unlinked');
  });
});
