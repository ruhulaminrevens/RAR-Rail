import { describe, expect, it } from 'vitest';
import { launchIds, seatsGot } from '../shared/family-launch';
import type { GroupBookingSlot } from '../shared/types';

const COACHES = ['KA', 'KHA', 'GA', 'GHA', 'UMA'];
const slot = (slotIndex: number, more: Partial<GroupBookingSlot> = {}): GroupBookingSlot => ({
  id: `s${slotIndex}`,
  planId: 'p',
  slotIndex,
  assigneeName: '',
  seatCount: 4,
  targetCoach: 'ANY',
  status: 'ready',
  bookedCoach: null,
  bookedSeats: null,
  updatedAt: '',
  ...more,
});

describe('family launch', () => {
  it('gives four IDs four different coaches and places', () => {
    const ids = launchIds([1, 2, 3, 4].map((n) => slot(n)), COACHES);
    expect(ids.map((i) => i.first[0])).toEqual(['KA', 'KHA', 'GA', 'GHA']);
    expect(ids.map((i) => i.lane)).toEqual([[0, 4], [1, 4], [2, 4], [3, 4]]);
    expect(ids[1].first).toEqual(['KHA', 'KA', 'GA', 'GHA', 'UMA']);
  });

  it('starts at most four IDs at once', () => {
    expect(launchIds([1, 2, 3, 4, 5, 6].map((n) => slot(n)), COACHES)).toHaveLength(4);
  });

  it('shares coaches when there are fewer than IDs, still with different places', () => {
    const ids = launchIds([1, 2, 3].map((n) => slot(n)), ['KA', 'KHA']);
    expect(ids.map((i) => i.first[0])).toEqual(['KA', 'KHA', 'KA']);
    expect(new Set(ids.map((i) => i.lane?.[0])).size).toBe(3);
  });

  it('keeps a coach the person chose, also one that is not on the list', () => {
    const ids = launchIds([slot(1, { targetCoach: 'GHA' }), slot(2, { targetCoach: 'XTR1' })], COACHES);
    expect(ids[0].first.slice(0, 2)).toEqual(['GHA', 'GA']);
    expect(ids[1].first[0]).toBe('XTR1');
  });

  it('looks for the other half of a 2 + 2 in the same coach first, with the others nearby', () => {
    const half = slot(1, { status: 'booked', bookedCoach: 'GA', bookedSeats: '7, 8' });
    const ids = launchIds([half, slot(2)], COACHES);
    expect(ids[0]).toMatchObject({ seats: 2, rest: true });
    expect(ids.map((i) => i.first[0])).toEqual(['GA', 'GA']);
  });

  it('counts the seats that were written down', () => {
    expect(seatsGot(slot(1))).toBe(0);
    expect(seatsGot(slot(1, { status: 'booked' }))).toBe(4);
    expect(seatsGot(slot(1, { status: 'booked', bookedSeats: 'GA-7, GA-8' }))).toBe(2);
    expect(seatsGot(slot(1, { status: 'booked', bookedSeats: '51, 52, 53, 54, 55' }))).toBe(4);
    expect(launchIds([slot(1, { status: 'booked' })], COACHES)).toEqual([]);
  });
});
