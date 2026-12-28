import { useState } from 'react';
import type { ExtensionSettings } from '../../../shared/extension-link';
import type { RunItem } from '../../../shared/run-windows';
import type { GroupBookingPlan, GroupBookingSlot, SeatClassCode, TrainDefinition } from '../../../shared/types';
import { api } from './api';
import type { IdPlan } from './booking';
import { findPlan, idRun, joinSeats, slotGot, type Got } from './family-run';
import { useRunWindows } from './run-windows';

interface Booking {
  /** Undefined when any train will do. Such a booking has no plan to save. */
  train: TrainDefinition | undefined;
  /** Station ids in travel order: two, or three when the journey is broken. */
  stops: string[];
  date: string;
  cls: SeatClassCode;
  ids: IdPlan[];
  names: string[];
  title: string;
  plans: GroupBookingPlan[];
  setPlans: (change: (prev: GroupBookingPlan[]) => GroupBookingPlan[]) => void;
  online: boolean;
  /** True while somebody looks at the Run. */
  watch: boolean;
}

/** The Run of one booking. The saved plans hold what was bought, the railway windows say what is going on now. */
export function useFamilyRun({ train, stops, date, cls, ids, names, title, plans, setPlans, online, watch }: Booking) {
  const windows = useRunWindows(online && watch);
  // Seats of a booking without a plan, by the slot id that stands in for it
  const [loose, setLoose] = useState<Record<string, Got>>({});
  const parts = stops.slice(1).map((to, k) => ({ from: stops[k], to }));
  const shares = ids.map((id) => id.seats);
  const saved = parts.map((part) => (train ? findPlan(plans, { train: train.number, ...part, date, cls, shares }) : undefined));

  const slotId = (own: Array<GroupBookingPlan | undefined>, i: number, k: number) =>
    own[k]?.slots[i].id ?? `${i + 1}.${k + 1}:${date}:${cls}:${parts[k].from}:${parts[k].to}`.slice(0, 60);
  const windowOf = (i: number) => windows.windows.find((w) => w.number === i + 1);
  const runs = ids.map((id, i) => {
    const slots = saved.map((plan) => plan?.slots[i]);
    const keys = parts.map((_, k) => slotId(saved, i, k));
    return idRun(
      id.seats,
      windowOf(i),
      keys,
      keys.map((key, k) => (slots[k] ? slotGot(slots[k]) : (loose[key] ?? { coach: '', seats: [] }))),
      slots,
    );
  });

  /** Saves the booking with everybody's part. A broken journey is two purchases, so it becomes two plans. */
  async function savePlans(): Promise<Array<GroupBookingPlan | undefined>> {
    if (!train) return saved;
    const made: GroupBookingPlan[] = [];
    const own = [...saved];
    for (const [k, part] of parts.entries()) {
      if (own[k]) continue;
      const wanted = {
        title: `${title.trim() || `${train.nameBn} ${train.number}`}${parts.length > 1 ? ` (${k + 1}/${parts.length})` : ''}`,
        trainNumber: train.number,
        fromStationId: part.from,
        toStationId: part.to,
        journeyDate: date,
        classCode: cls,
        totalSeats: shares.reduce((sum, n) => sum + n, 0),
      };
      const people = ids.map((id, i) => ({ seats: id.seats, coach: id.coach || undefined, name: names[i]?.trim() || `ID ${i + 1}` }));
      const plan = await api.createGroupPlan({ ...wanted, assigneeNames: people.map((p) => p.name), ids: people.map(({ seats, coach }) => ({ seats, coach })) }).then(
        (res) => res.plan,
        () => localPlan(wanted, people),
      );
      own[k] = plan;
      made.push(plan);
    }
    if (made.length) setPlans((prev) => [...made, ...prev]);
    return own;
  }

  function changeSlot(plan: GroupBookingPlan, slot: GroupBookingSlot, patch: Partial<GroupBookingSlot>) {
    setPlans((prev) => prev.map((p) => (p.id !== plan.id ? p : { ...p, slots: p.slots.map((s) => (s.id === slot.id ? { ...s, ...patch } : s)) })));
    if (online) void api.updateGroupSlot(plan.id, slot.id, patch).catch(() => {});
  }

  /** The same change in every part of the journey, for a name or a coach. */
  const changeId = (i: number, patch: Partial<GroupBookingSlot>) => saved.forEach((plan) => plan && changeSlot(plan, plan.slots[i], patch));

  async function buy(i: number, got: Got) {
    const { leg } = runs[i];
    const plan = (await savePlans())[leg];
    if (!plan) {
      const key = slotId(saved, i, leg);
      setLoose((prev) => ({ ...prev, [key]: joinSeats(prev[key] ?? { coach: '', seats: [] }, got) }));
      return;
    }
    const all = joinSeats(slotGot(plan.slots[i]), got);
    changeSlot(plan, plan.slots[i], { status: 'booked', bookedCoach: all.coach || null, bookedSeats: all.seats.join(', ') || null });
  }

  return {
    runs,
    saved: Boolean(train) && saved.every(Boolean),
    slots: ids.map((_, i) => saved[0]?.slots[i]),
    /** False when the server did not answer, so what is shown may be old. */
    reached: windows.reached,
    savePlans,
    changeId,
    /** The seats in the checkout of this ID's window were paid. */
    paid: (i: number) => buy(i, windowSeats(runs[i])),
    buy,
    async start(chosen: number[], trip: (i: number, leg: number) => RunItem['trip'], settings: (i: number, lane: ExtensionSettings['lane']) => ExtensionSettings, releaseAt: number | null) {
      const own = await savePlans();
      await windows.run(
        chosen.map((i, place) => ({
          number: i + 1,
          slotId: slotId(own, i, runs[i].leg),
          trip: trip(i, runs[i].leg),
          settings: settings(i, chosen.length > 1 ? [place, chosen.length] : null),
        })),
        releaseAt,
      );
    },
    stop: windows.stop,
    link: (i: number) => api.linkWindow(i + 1).then((res) => res.code),
    unlink: (i: number) => api.unlinkWindow(i + 1).then(() => windows.refresh()),
  };
}

export type FamilyRun = ReturnType<typeof useFamilyRun>;

const windowSeats = (run: { leg: number; legs: Got[] }): Got => run.legs[run.leg];

/** Without the server the plan stays on this phone. */
function localPlan(wanted: Omit<GroupBookingPlan, 'id' | 'ownerId' | 'notes' | 'createdAt' | 'slots'>, people: Array<{ seats: number; coach?: string; name: string }>): GroupBookingPlan {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  return {
    ...wanted,
    id,
    ownerId: 'offline',
    notes: '',
    createdAt: now,
    slots: people.map((p, i) => ({
      id: crypto.randomUUID(),
      planId: id,
      slotIndex: i + 1,
      assigneeName: p.name,
      seatCount: p.seats,
      targetCoach: p.coach ?? 'ANY',
      status: 'ready',
      bookedCoach: null,
      bookedSeats: null,
      updatedAt: now,
    })),
  };
}
