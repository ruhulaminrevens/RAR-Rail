import { afterEach, describe, expect, it, vi } from 'vitest';
import { runMasterCron } from '../worker/src/cron';
import type { Env } from '../worker/src/env';

const OPENS_AT = '2027-01-03T02:00:00.000Z';
const minutesBefore = (m: number) => Date.parse(OPENS_AT) - m * 60_000;

function makeEnv(lastStage: string | null = null) {
  const updates: unknown[][] = [];
  const row = {
    id: 'w1',
    train_number: '705',
    from_station_id: 'dhaka',
    to_station_id: 'santahar',
    journey_date: '2027-01-10',
    class_code: 'SNIGDHA',
    qty: 4,
    opens_at_iso: OPENS_AT,
    last_alert_stage: lastStage,
    telegram_chat_id: '123456789',
  };
  const DB = {
    prepare: () => ({
      bind: (...args: unknown[]) => ({
        all: async () => ({ results: [row] }),
        run: async () => updates.push(args),
      }),
    }),
  };
  return { env: { DB, TELEGRAM_BOT_TOKEN: 'test-token' } as unknown as Env, updates };
}

function mockTelegram(status: number) {
  const spy = vi.fn(async (_url: string, _init: { body: string }) => new Response('{}', { status }));
  vi.stubGlobal('fetch', spy);
  return spy;
}

describe('Ticket drop Telegram alerts', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends the T-15 alert, then the T-5 alert', async () => {
    const spy = mockTelegram(200);
    const first = makeEnv();
    await runMasterCron(first.env, minutesBefore(15));
    expect(first.updates).toEqual([['T15', 'T15', 'w1']]);
    expect(JSON.parse(spy.mock.calls[0][1].body).text).toContain('15 মিনিট');

    const second = makeEnv('T15');
    await runMasterCron(second.env, minutesBefore(5));
    expect(second.updates).toEqual([['T5', 'T5', 'w1']]);
  });

  it('does not repeat an alert already sent for the stage', async () => {
    const spy = mockTelegram(200);
    await runMasterCron(makeEnv('T15').env, minutesBefore(10));
    await runMasterCron(makeEnv('T5').env, minutesBefore(0));
    expect(spy).not.toHaveBeenCalled();
  });

  it('keeps the stage unchanged when Telegram rejects the message, so it is retried', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockTelegram(500);
    const { env, updates } = makeEnv();
    await runMasterCron(env, minutesBefore(15));
    expect(updates).toEqual([]);
  });

  it('says sales have started when a late alert goes out after opening', async () => {
    const spy = mockTelegram(200);
    await runMasterCron(makeEnv('T15').env, minutesBefore(-5));
    expect(JSON.parse(spy.mock.calls[0][1].body).text).toContain('শুরু হয়ে গেছে');
  });
});
