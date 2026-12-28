import { afterEach, describe, expect, it, vi } from 'vitest';
import { runMasterCron } from '../worker/src/cron';
import type { Env } from '../worker/src/env';
import { createTestDb } from './helpers/d1';
import { createPushClient } from './helpers/push-client';

const OPENS_AT = '2027-01-03T02:00:00.000Z';
const minutesBefore = (m: number) => Date.parse(OPENS_AT) - m * 60_000;

function setup(options: { chat?: string | null; push?: boolean; prefs?: object } = {}) {
  const db = createTestDb();
  db.addUser('u1', { chat: options.chat === undefined ? '123456789' : options.chat });
  db.sql
    .prepare(
      `INSERT INTO trip_watches (id, user_id, train_number, from_station_id, to_station_id, journey_date, class_code, qty, opens_at_iso, created_at)
       VALUES ('w1', 'u1', '705', 'dhaka', 'santahar', '2027-01-10', 'SNIGDHA', 4, ?, '2026-12-28')`,
    )
    .run(OPENS_AT);
  const client = createPushClient();
  if (options.push) {
    db.sql
      .prepare("INSERT INTO push_subscriptions VALUES (?, 'u1', ?, ?, '2026-12-28')")
      .run(client.endpoint, client.keys.p256dh, client.keys.auth);
  }
  if (options.prefs) {
    db.sql.prepare("INSERT INTO notify_prefs VALUES ('u1', ?, '2026-12-28')").run(JSON.stringify(options.prefs));
  }
  const env = { DB: db.DB, TELEGRAM_BOT_TOKEN: 'test-token' } as unknown as Env;
  const watch = () =>
    db.sql.prepare("SELECT status, last_alert_stage AS stage FROM trip_watches WHERE id = 'w1'").get() as {
      status: string;
      stage: string | null;
    };
  return { ...db, env, client, watch };
}

function mockFetch(status: (url: string) => number = () => 200) {
  const spy = vi.fn(async (url: string, _init: RequestInit) => new Response(null, { status: status(url) }));
  vi.stubGlobal('fetch', spy);
  return {
    telegram: () =>
      spy.mock.calls.filter(([u]) => u.includes('telegram')).map(([, i]) => JSON.parse(String(i.body)).text as string),
    push: () => spy.mock.calls.filter(([u]) => !/telegram|railway|shohoz/.test(u)).map(([, i]) => i),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Ticket opening alerts', () => {
  it('sends the T-15 alert, then the T-5 alert, once each', async () => {
    const sent = mockFetch();
    const t = setup();
    await runMasterCron(t.env, minutesBefore(15));
    expect(t.watch()).toMatchObject({ status: 'active', stage: 'T15' });
    expect(sent.telegram()[0]).toContain('15 মিনিট');

    await runMasterCron(t.env, minutesBefore(10));
    expect(sent.telegram()).toHaveLength(1);

    await runMasterCron(t.env, minutesBefore(5));
    expect(t.watch()).toMatchObject({ status: 'notified', stage: 'T5' });
    await runMasterCron(t.env, minutesBefore(0));
    expect(sent.telegram()).toHaveLength(2);
  });

  it('keeps the stage unchanged when Telegram rejects the message, so it is retried', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch(() => 500);
    const t = setup();
    await runMasterCron(t.env, minutesBefore(15));
    expect(t.watch().stage).toBeNull();
  });

  it('says sales have started when a late alert goes out after opening', async () => {
    const sent = mockFetch();
    await runMasterCron(setup().env, minutesBefore(-5));
    expect(sent.telegram()[0]).toContain('শুরু হয়ে গেছে');
  });

  it('reaches a member who has phone notifications but no Telegram', async () => {
    const sent = mockFetch();
    const t = setup({ chat: null, push: true });
    await runMasterCron(t.env, minutesBefore(15));
    expect(sent.telegram()).toHaveLength(0);
    const message = JSON.parse(t.client.decrypt(sent.push()[0].body as Uint8Array));
    expect(message.title).toContain('15 মিনিট');
    expect(message.url).toContain('https://eticket.railway.gov.bd/');
    expect(t.watch().stage).toBe('T15');
  });

  it('still counts as sent through the phone when Telegram is down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch((url) => (url.includes('telegram') ? 500 : 201));
    const t = setup({ push: true });
    await runMasterCron(t.env, minutesBefore(15));
    expect(t.watch().stage).toBe('T15');
  });

  it('respects the channel choice for each event', async () => {
    const sent = mockFetch();
    const t = setup({ push: true, prefs: { drop15: { telegram: false, push: true } } });
    await runMasterCron(t.env, minutesBefore(15));
    expect([sent.telegram().length, sent.push().length]).toEqual([0, 1]);
    await runMasterCron(t.env, minutesBefore(5));
    expect([sent.telegram().length, sent.push().length]).toEqual([1, 2]);
  });

  it('sends nothing to a suspended member', async () => {
    const sent = mockFetch();
    const t = setup({ push: true });
    t.sql.exec("UPDATE users SET status = 'suspended'");
    await runMasterCron(t.env, minutesBefore(15));
    expect([sent.telegram().length, sent.push().length]).toEqual([0, 0]);
  });

  it('forgets a device that the push service reports as gone', async () => {
    mockFetch((url) => (url.includes('telegram') ? 200 : 410));
    const t = setup({ push: true });
    await runMasterCron(t.env, minutesBefore(15));
    expect(t.sql.prepare('SELECT COUNT(*) AS n FROM push_subscriptions').get()).toMatchObject({ n: 0 });
  });
});

describe('Destination alarm', () => {
  it('goes out once, before arrival', async () => {
    const sent = mockFetch();
    const t = setup();
    t.sql.exec(`INSERT INTO arrival_alarms (id, user_id, train_number, to_station_id, arrives_at_iso, due_at_iso, created_at)
      VALUES ('a1', 'u1', '705', 'santahar', '2027-01-10T09:05:00.000Z', '2027-01-10T08:45:00.000Z', '2026-12-28')`);
    await runMasterCron(t.env, Date.parse('2027-01-10T08:35:00Z'));
    expect(sent.telegram()).toHaveLength(0);
    await runMasterCron(t.env, Date.parse('2027-01-10T08:45:00Z'));
    await runMasterCron(t.env, Date.parse('2027-01-10T08:50:00Z'));
    expect(sent.telegram()).toHaveLength(1);
    expect(sent.telegram()[0]).toContain('সান্তাহার');
  });
});
