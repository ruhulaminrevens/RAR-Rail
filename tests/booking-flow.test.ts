import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RunWindow, WindowState } from '../shared/run-windows';
import type { GroupBookingPlan, GroupBookingSlot } from '../shared/types';
import { peoplePerId, planIds, suggestBackups, suggestTrain, trainsOnRoute, wayFare } from '../web/src/lib/booking';
import { familyStage, findPlan, idRun, joinSeats, ownName, slotGot } from '../web/src/lib/family-run';
import { signSessionToken } from '../worker/src/crypto';
import type { Env } from '../worker/src/env';
import worker from '../worker/src/index';
import { createTestDb } from './helpers/d1';

const COACHES = ['KA', 'KHA', 'GA', 'GHA', 'UMA'];
const NONE = { coach: '', seats: [] };

describe('one booking over several IDs', () => {
  it('counts both parts of a broken journey towards the four tickets of an ID', () => {
    expect(peoplePerId(6, 1)).toEqual([3, 3]);
    expect(peoplePerId(5, 2)).toEqual([2, 2, 1]);
  });

  it('starts IDs in different coaches, and an ID with its own coach there', () => {
    expect(planIds([4, 4, 4], COACHES, '').map((i) => i.coach)).toEqual(['KA', 'KHA', 'GA']);
    expect(planIds([4, 4], COACHES, 'GA', [undefined, 'UMA']).map((i) => i.coach)).toEqual(['GA', 'UMA']);
    expect(planIds([4, 4], COACHES, 'GA')[0].first).toEqual(['GA', 'KHA', 'GHA', 'KA', 'UMA']);
  });

  it('does not offer a train that has left today', () => {
    // 6 PM in Dhaka on Sunday 3 January
    const list = trainsOnRoute('dhaka', 'santahar', '2027-01-03', new Date('2027-01-03T12:00:00Z'));
    expect(list.some((t) => t.left)).toBe(true);
    for (const t of list) expect(t.left).toBe(t.leg.departure < '18:00');
    expect(list.every((t) => !(t.left && t.runs))).toBe(true);
    expect(suggestTrain(list, 'S_CHAIR')!.leg.departure >= '18:00').toBe(true);
    expect(trainsOnRoute('dhaka', 'santahar', '2027-01-04', new Date('2027-01-03T12:00:00Z')).some((t) => t.left)).toBe(false);
  });

  it('runs four IDs at a time', () => {
    expect(planIds(peoplePerId(20, 1), COACHES, '').map((i) => i.round)).toEqual([0, 0, 0, 0, 1]);
  });

  it('suggests a train that runs, with backups of the same class', () => {
    const list = trainsOnRoute('dhaka', 'santahar', '2027-01-03');
    const best = suggestTrain(list, 'S_CHAIR')!;
    expect(best.runs && best.train.classes.includes('S_CHAIR')).toBe(true);
    const backups = suggestBackups(list, best, 'S_CHAIR');
    expect(backups).toHaveLength(2);
    expect(backups.join()).not.toContain(best.train.number);
    expect(wayFare(best.train, ['dhaka', 'santahar'], 'S_CHAIR')!.amount).toBeGreaterThan(0);
  });
});

describe('what an ID is doing', () => {
  const state = (more: Partial<WindowState>): WindowState => ({ phase: 'ready', busy: false, error: false, visible: true, message: '', run: 'r', held: null, ...more });
  const win = (slotId: string, more: Partial<RunWindow> = {}): RunWindow => ({
    number: 1,
    linked: true,
    online: true,
    version: '0.12.0',
    state: state({}),
    command: { id: 'r', slotId, taken: true, expired: false, releaseAt: null },
    held: null,
    ...more,
  });

  it('follows the window from the search to seats in the checkout', () => {
    expect(idRun(2, win('a', { state: state({ busy: true, phase: 'searching', message: 'KA\nmore' }) }), ['a'], [NONE])).toMatchObject({ stage: 'searching', want: 2, message: 'KA' });
    expect(idRun(2, win('a', { held: { coach: 'KA', seats: ['KA-26', 'KA-27'] } }), ['a'], [NONE])).toMatchObject({ stage: 'held', legs: [{ coach: 'KA', seats: [26, 27] }] });
  });

  it('is free for the rest after a part was paid, though the window still names those seats', () => {
    const held = { coach: 'KA', seats: ['KA-26', 'KA-27'] };
    expect(idRun(4, win('a', { held }), ['a'], [{ coach: 'KA', seats: [26, 27] }])).toMatchObject({ stage: 'ready', status: 'ready', want: 2 });
  });

  it('goes on to the second part of a broken journey, and is done after it', () => {
    const got = { coach: 'KA', seats: [1, 2] };
    expect(idRun(2, win('a'), ['a', 'b'], [got, NONE])).toMatchObject({ stage: 'ready', leg: 1, want: 2 });
    const done = idRun(2, win('b'), ['a', 'b'], [got, got]);
    expect(done.stage).toBe('paid');
    expect(familyStage([done, done])).toBe('paid');
    expect(familyStage([done, idRun(2, undefined, ['a'], [NONE])])).toBe('ready');
  });

  it('keeps seats of two coaches together', () => {
    expect(joinSeats({ coach: 'KA', seats: [1, 2] }, { coach: 'GA', seats: [5] })).toEqual({ coach: 'KA/GA', seats: [1, 2, 5] });
  });

  it('counts a slot that was marked as bought without seat numbers', () => {
    const slot = { status: 'booked', bookedCoach: 'ANY', bookedSeats: null, assigneeName: 'Family ID #1' } as GroupBookingSlot;
    expect(slotGot(slot)).toEqual(NONE);
    expect(idRun(4, undefined, ['a'], [slotGot(slot)], [slot]).stage).toBe('paid');
    expect(ownName(slot)).toBe('');
    expect(ownName({ ...slot, assigneeName: 'Ruhul' })).toBe('Ruhul');
  });
});

describe('the saved plan of a booking', () => {
  let env: Env;
  beforeEach(() => {
    const db = createTestDb();
    db.addUser('ruhul');
    env = { DB: db.DB, SESSION_SECRET: 's' } as unknown as Env;
  });
  afterEach(() => vi.unstubAllGlobals());

  async function call(path: string, method = 'GET', body?: unknown) {
    const res = await worker.fetch(
      new Request(`https://x/api/group-plans${path}`, { method, headers: { cookie: `rar_rail_session=${await signSessionToken('ruhul', 's')}` }, body: body === undefined ? undefined : JSON.stringify(body) }),
      env,
      { waitUntil: () => {} } as unknown as ExecutionContext,
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, data: (await res.json()) as any };
  }
  const wanted = { trainNumber: '793', fromStationId: 'dhaka', toStationId: 'santahar', journeyDate: '2027-01-03', classCode: 'S_CHAIR', totalSeats: 4 };

  it('keeps the seats and coach of each ID, and refuses shares that do not add up', async () => {
    const { data } = await call('', 'POST', { ...wanted, assigneeNames: ['Ruhul', 'ID 2'], ids: [{ seats: 2, coach: 'ka' }, { seats: 2 }] });
    expect(data.plan.slots.map((s: GroupBookingSlot) => [s.assigneeName, s.seatCount, s.targetCoach])).toEqual([['Ruhul', 2, 'KA'], ['ID 2', 2, 'ANY']]);
    const { plans } = (await call('')).data as { plans: GroupBookingPlan[] };
    const key = { train: '793', from: 'dhaka', to: 'santahar', date: '2027-01-03', cls: 'S_CHAIR' as const };
    expect(findPlan(plans, { ...key, shares: [2, 2] })?.id).toBe(data.plan.id);
    expect(findPlan(plans, { ...key, shares: 4 })?.id).toBe(data.plan.id);
    expect(findPlan(plans, { ...key, shares: [4] })).toBeUndefined();
    for (const ids of [[{ seats: 5 }], [{ seats: 2 }], [{ seats: 4, coach: 7 }], 'x', [null]]) expect((await call('', 'POST', { ...wanted, ids })).status).toBe(422);
  });

  it('does not lose bought seats when only the name changes', async () => {
    const { plan } = (await call('', 'POST', wanted)).data;
    const slot = `/${plan.id}/slots/${plan.slots[0].id}`;
    const now = async () => (await call('')).data.plans[0].slots[0];
    await call(slot, 'PATCH', { status: 'booked', bookedCoach: 'KA', bookedSeats: '1, 2' });
    await call(slot, 'PATCH', { assigneeName: 'Rina' });
    expect(await now()).toMatchObject({ assigneeName: 'Rina', bookedCoach: 'KA', bookedSeats: '1, 2' });
    await call(slot, 'PATCH', { status: 'ready', bookedCoach: null, bookedSeats: null });
    expect(await now()).toMatchObject({ status: 'ready', bookedCoach: null, bookedSeats: null });
  });
});
