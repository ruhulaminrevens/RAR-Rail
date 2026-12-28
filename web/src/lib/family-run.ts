import { useEffect, useRef, useState } from 'react';

/** Where one ID is. After `held` the person takes over: OTP and payment. */
export type RunStage = 'ready' | 'armed' | 'searching' | 'held' | 'paid' | 'none';

export interface IdRun {
  stage: RunStage;
  coach: string;
  seats: number[];
}

export interface FamilyRun {
  ids: IdRun[];
  /** True when nothing real is behind it: the approved design runs on example answers. */
  example: boolean;
  arm: () => void;
  start: () => void;
  stop: () => void;
  markPaid: (index: number) => void;
  /** The person bought this ID's seats without a run. */
  setBought: (index: number, coach: string, seats: number[]) => void;
}

const READY: IdRun = { stage: 'ready', coach: '', seats: [] };
const STEP_MS = 1100;

/** Seats in five rows across the coach (2 + aisle + 3), filled so that the group sits together. */
export function seatsTogether(shares: number[], from = 26): number[][] {
  let next = from;
  return shares.map((n) => Array.from({ length: n }, () => next++));
}

/** Example run for the design: every ID waits, searches, and then holds seats side by side in one coach. */
export function useExampleRun(shares: number[], coaches: string[]): FamilyRun {
  const key = shares.join('+');
  const [state, setState] = useState<{ key: string; ids: IdRun[] }>({ key, ids: shares.map(() => READY) });
  const timers = useRef<number[]>([]);
  const ids = state.key === key ? state.ids : shares.map(() => READY);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, [key]);

  const setOne = (index: number, run: IdRun) => setState((prev) => ({ key, ids: prev.ids.map((r, i) => (i === index ? run : r)) }));

  return {
    ids,
    example: true,
    arm: () => {
      clear();
      setState({ key, ids: ids.map((r) => (r.stage === 'paid' ? r : { ...READY, stage: 'armed' })) });
    },
    start: () => {
      clear();
      setState({ key, ids: ids.map((r) => (r.stage === 'paid' ? r : { ...READY, stage: 'searching' })) });
      const seats = seatsTogether(shares);
      timers.current = shares.flatMap((_, i) => (ids[i].stage === 'paid' ? [] : window.setTimeout(() => setOne(i, { stage: 'held', coach: coaches[i], seats: seats[i] }), STEP_MS * (i + 1.4))));
    },
    stop: () => {
      clear();
      setState({ key, ids: ids.map((r) => (r.stage === 'held' || r.stage === 'paid' ? r : READY)) });
    },
    markPaid: (index) => setOne(index, { ...ids[index], stage: 'paid' }),
    setBought: (index, coach, seats) => setOne(index, { stage: 'paid', coach, seats }),
  };
}
