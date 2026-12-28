import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TRAIN_BY_NUMBER } from '../shared/br-data';
import { plannedStops, positionAt, runMinutesToMs, type LiveTrain, type LiveTrainDetail, type TrainMessage } from '../shared/live-train';
import type { PublicUser } from '../shared/types';
import type { Env } from '../worker/src/env';
import { cleanUpLive, handleLiveRoute } from '../worker/src/routes/live';
import { createTestDb } from './helpers/d1';

const RUN = '2026-12-28';
const train = TRAIN_BY_NUMBER['705'];
const plan = plannedStops(train);
const natore = plan.find((s) => s.stationId === 'natore')!;

describe('Live train routes', () => {
  let db: ReturnType<typeof createTestDb>;
  let env: Env;
  let sent: string[];
  let waiting: Promise<unknown>[];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    db = createTestDb();
    db.addUser('rider', { name: 'Rider' });
    db.addUser('waiter', { name: 'Waiter', chat: '111' });
    env = { DB: db.DB, TELEGRAM_BOT_TOKEN: 't' } as unknown as Env;
    sent = [];
    waiting = [];
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      sent.push(JSON.parse(init.body).text);
      return new Response('{}');
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function call<R>(who: string, method: string, path: string, body?: unknown, role = 'family'): Promise<{ status: number; data: R }> {
    const request = new Request(`https://x/api/live${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    const user = { id: who, name: who, role, status: 'approved' } as PublicUser;
    const ctx = { waitUntil: (p: Promise<unknown>) => waiting.push(p) } as unknown as ExecutionContext;
    const res = await handleLiveRoute(user, request, new URL(request.url).pathname, env, ctx);
    await Promise.all(waiting);
    return { status: res.status, data: (await res.json()) as R };
  }

  /** The rider is `past` km beyond Natore, `late` minutes behind the timetable. */
  const ride = (who: string, past: number, late: number, speed: number | null = 60) => {
    const next = plan[plan.indexOf(natore) + 1];
    const share = past / (next.km - natore.km);
    vi.setSystemTime(runMinutesToMs(RUN, natore.departs! + share * (next.arrives! - natore.departs!) + late));
    return call<{ arrived: boolean; delay: number }>(who, 'POST', '/trains/705/position', { ...positionAt(train, natore.km + past)!, speed });
  };

  it('shows a train to other members with its delay, and never who sent it', async () => {
    expect((await ride('rider', 5, 25)).data).toMatchObject({ arrived: false, delay: 25 });
    const { data } = await call<{ trains: LiveTrain[] }>('waiter', 'GET', '');
    expect(data.trains).toHaveLength(1);
    expect(data.trains[0]).toMatchObject({ trainNumber: '705', runDate: RUN, delay: 25 });
    expect(JSON.stringify(data)).not.toMatch(/rider/i);
    const columns = db.sql.prepare("SELECT name FROM pragma_table_info('train_track') UNION SELECT name FROM pragma_table_info('live_trains')").all();
    expect(JSON.stringify(columns)).not.toContain('user');
    const detail = (await call<LiveTrainDetail>('waiter', 'GET', '/trains/705')).data;
    expect(detail).toMatchObject({ onTrain: 1, following: false });
    expect(detail.track).toHaveLength(1);
  });

  it('takes nothing from a phone that is somewhere else', async () => {
    vi.setSystemTime(runMinutesToMs(RUN, natore.departs!));
    expect(await call('rider', 'POST', '/trains/705/position', { lat: 22.33, lon: 91.83 })).toMatchObject({ status: 409, data: { error: 'OFF_ROUTE' } });
    expect((await call('rider', 'POST', '/trains/705/position', { lat: 'x' })).status).toBe(422);
    expect((await call('rider', 'GET', '/trains/1')).status).toBe(404);
    expect((await call<{ trains: LiveTrain[] }>('waiter', 'GET', '')).data.trains).toHaveLength(0);
  });

  it('is not moved by someone standing at a station further on', async () => {
    await ride('rider', 5, 25);
    const next = plan[plan.indexOf(natore) + 1];
    await call('waiter', 'POST', '/trains/705/position', { ...positionAt(train, next.km)!, speed: 0 });
    const { data } = await call<{ trains: LiveTrain[] }>('waiter', 'GET', '');
    expect(Math.abs(data.trains[0].km - natore.km - 5)).toBeLessThan(1);
  });

  it('forgets the sharing person when they stop', async () => {
    await ride('rider', 5, 0);
    await call('rider', 'DELETE', '/share');
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM live_shares').get()).toEqual({ n: 0 });
  });

  it('tells followers once when the train goes live', async () => {
    await call('waiter', 'PUT', '/trains/705/follow', { on: true });
    await ride('rider', 5, 25);
    await ride('rider', 6, 25);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('25 মিনিট দেরি');
    await call('waiter', 'PUT', '/trains/705/follow', { on: false });
    expect((await call<LiveTrainDetail>('waiter', 'GET', '/trains/705')).data.followers).toBe(0);
  });

  it('lets only people on the train report its status', async () => {
    vi.setSystemTime(runMinutesToMs(RUN, natore.departs!));
    expect(await call('waiter', 'POST', '/trains/705/messages', { status: 'left', stationId: 'natore' })).toMatchObject({ status: 403, data: { error: 'NOT_ON_TRAIN' } });
    await ride('rider', 5, 0);
    const { data } = await call<{ messages: TrainMessage[] }>('rider', 'POST', '/trains/705/messages', { status: 'left', stationId: 'natore' });
    expect(data.messages[0]).toMatchObject({ kind: 'status', text: 'নাটোর ছেড়ে গেছে', onTrain: true });
    expect((await call('rider', 'POST', '/trains/705/messages', { status: 'left', stationId: 'sylhet' })).status).toBe(422);
  });

  it('carries messages, replies and polls with one vote each', async () => {
    vi.setSystemTime(runMinutesToMs(RUN, natore.departs!));
    const first = (await call<{ messages: TrainMessage[] }>('waiter', 'POST', '/trains/705/messages', { text: ' কোথায়? ', coach: 'cha' })).data.messages[0];
    expect(first).toMatchObject({ text: 'কোথায়?', coach: 'CHA', onTrain: false });
    vi.setSystemTime(Date.now() + 1000);
    const poll = (await call<{ messages: TrainMessage[] }>('rider', 'POST', '/trains/705/messages', { text: 'কে নামবেন?', options: ['আমি', 'না'], replyTo: first.id })).data.messages[1];
    expect(poll).toMatchObject({ kind: 'poll', replyTo: { userName: 'waiter' } });
    await call('waiter', 'PUT', `/messages/${poll.id}/vote`, { option: 0 });
    await call('waiter', 'PUT', `/messages/${poll.id}/vote`, { option: 1 });
    expect((await call('waiter', 'PUT', `/messages/${poll.id}/vote`, { option: 5 })).status).toBe(422);
    const seen = (await call<{ messages: TrainMessage[] }>('waiter', 'GET', '/trains/705/messages')).data.messages[1];
    expect(seen).toMatchObject({ myVote: 1, options: [{ votes: 0 }, { votes: 1 }] });
    expect((await call('rider', 'POST', '/trains/705/messages', { text: 'x', options: ['ক', 'ক'] })).status).toBe(422);
  });

  it('lets people delete their own messages, and the admin any', async () => {
    vi.setSystemTime(runMinutesToMs(RUN, natore.departs!));
    const { id } = (await call<{ messages: TrainMessage[] }>('rider', 'POST', '/trains/705/messages', { text: 'ক' })).data.messages[0];
    expect((await call('waiter', 'DELETE', `/messages/${id}`)).status).toBe(404);
    expect((await call('waiter', 'DELETE', `/messages/${id}`, undefined, 'admin')).status).toBe(200);
  });

  it('stops a flood of messages', async () => {
    vi.setSystemTime(runMinutesToMs(RUN, natore.departs!));
    for (let i = 0; i < 10; i++) await call('rider', 'POST', '/trains/705/messages', { text: `${i}` });
    expect((await call('rider', 'POST', '/trains/705/messages', { text: 'x' })).status).toBe(429);
  });

  it('deletes the chat a day after the journey and the track after two weeks', async () => {
    await ride('rider', 5, 0);
    await call('rider', 'POST', '/trains/705/messages', { text: 'ক' });
    const count = (table: string) => (db.sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    const end = runMinutesToMs(RUN, plan.at(-1)!.arrives!);
    await cleanUpLive(env, end + 23 * 3_600_000);
    expect([count('train_messages'), count('train_track'), count('live_shares')]).toEqual([1, 1, 0]);
    await cleanUpLive(env, end + 25 * 3_600_000);
    expect([count('train_messages'), count('train_track')]).toEqual([0, 1]);
    await cleanUpLive(env, end + 16 * 86_400_000);
    expect(count('train_track')).toBe(0);
  });
});
