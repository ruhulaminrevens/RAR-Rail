import { describe, expect, it } from 'vitest';
import { TRAIN_BY_NUMBER, TRAINS } from '../shared/br-data';
import {
  currentRun,
  delayAt,
  matchPosition,
  measuredStops,
  plannedKmAt,
  plannedMoment,
  plannedPosition,
  plannedStops,
  positionAt,
  reportRun,
  runMinutesToMs,
  type TrackPoint,
} from '../shared/live-train';
import { distanceKm, GEO_BY_STATION, headingAtKm, pathBetween, trainPath } from '../shared/rail-map';

const train = TRAIN_BY_NUMBER['705'];
const plan = plannedStops(train);
const RUN = '2026-12-28';
const stop = (id: string) => plan.find((s) => s.stationId === id)!;

describe('Train positions', () => {
  it('says what the timetable has a train doing: standing, then on its way to the next stop', () => {
    const i = plan.findIndex((s) => s.arrives !== null && s.departs !== null && s.departs - s.arrives >= 2);
    const [here, next] = [plan[i], plan[i + 1]];
    const standing = plannedMoment(train, runMinutesToMs(RUN, here.arrives! + 1))!;
    expect(standing).toMatchObject({ standing: here, next, speed: 0, leavesAtMs: runMinutesToMs(RUN, here.departs!) });
    const moving = plannedMoment(train, runMinutesToMs(RUN, here.departs! + 1))!;
    expect(moving).toMatchObject({ standing: null, before: here, next, nextAtMs: runMinutesToMs(RUN, next.arrives!) });
    expect(moving.speed).toBeCloseTo(((next.km - here.km) / (next.arrives! - here.departs!)) * 60);
  });

  it('has a next stop for every train on its way at any time of a day', () => {
    for (let minute = 0; minute < 1440; minute += 20)
      for (const t of TRAINS) {
        const at = runMinutesToMs(RUN, minute);
        const moment = plannedMoment(t, at);
        if (moment) expect(moment.nextAtMs, t.number).toBeGreaterThan(at);
        expect(moment === null, t.number).toBe(plannedPosition(t, at) === null);
      }
  });

  it('cuts a part out of the way and knows its direction', () => {
    const path = trainPath(train);
    const part = pathBetween(path, 20, 60);
    expect(distanceKm(part[0], positionAt(train, 20)!)).toBeLessThan(0.01);
    expect(distanceKm(part.at(-1)!, positionAt(train, 60)!)).toBeLessThan(0.01);
    // Dhaka to Joydebpur goes north, up to the very end of the way there is a direction
    expect(Math.cos(headingAtKm(path, 20))).toBeGreaterThan(0.5);
    expect(Number.isFinite(headingAtKm(path, path.at(-1)!.km))).toBe(true);
  });

  it('turns a phone position into the place and delay of the run', () => {
    const santahar = stop('santahar');
    const now = runMinutesToMs(RUN, santahar.departs! + 25);
    const match = matchPosition(train, GEO_BY_STATION.get('santahar')!, now);
    expect(match).toMatchObject({ ok: true, runDate: RUN, delay: 25 });
    expect(match.ok && Math.abs(match.km - santahar.km)).toBeLessThan(0.5);
  });

  it('knows the run of the day before after midnight', () => {
    const overnight = TRAINS.find((t) => t.offDay === null && plannedStops(t).at(-1)!.arrives! > 1440 + 120)!;
    const last = plannedStops(overnight).findIndex((s) => (s.arrives ?? 0) > 1440);
    const at = plannedStops(overnight)[last];
    const match = matchPosition(overnight, GEO_BY_STATION.get(at.stationId)!, runMinutesToMs(RUN, at.arrives! + 1));
    expect(match).toMatchObject({ ok: true, runDate: RUN });
  });

  it('refuses a phone that is not on the way of the train', () => {
    expect(matchPosition(train, { lat: 22.33, lon: 91.83 }, runMinutesToMs(RUN, stop('santahar').departs!))).toEqual({ ok: false, reason: 'OFF_ROUTE' });
  });

  it('refuses someone who waits at a station long before the train is due', () => {
    const now = runMinutesToMs(RUN, stop('santahar').arrives! - 120);
    expect(matchPosition(train, GEO_BY_STATION.get('santahar')!, now)).toEqual({ ok: false, reason: 'NOT_RUNNING' });
  });

  it('accepts the first station a little before departure, without a delay', () => {
    expect(matchPosition(train, GEO_BY_STATION.get('dhaka')!, runMinutesToMs(RUN, plan[0].departs! - 20))).toMatchObject({ ok: true, delay: 0 });
  });

  it('counts no delay while the train stands at a stop within its planned stay', () => {
    const s = plan.find((p) => p.arrives !== null && p.departs !== null && p.departs - p.arrives >= 3)!;
    expect(delayAt(plan, s.km, s.departs! - 1)).toBe(0);
    expect(delayAt(plan, s.km, s.departs! + 12)).toBe(12);
  });

  it('gives back the planned place at the planned time', () => {
    for (const s of plan) expect(plannedKmAt(plan, s.arrives ?? s.departs!)).toBeCloseTo(s.km);
  });

  it('has no planned position on the weekly day off', () => {
    const resting = TRAINS.find((t) => t.offDay === 1 && plannedStops(t).at(-1)!.arrives! < 1440)!;
    const noon = (plannedStops(resting)[0].departs! + plannedStops(resting).at(-1)!.arrives!) / 2;
    expect(plannedPosition(resting, runMinutesToMs('2026-12-28', noon))).toBeNull();
    expect(plannedPosition(resting, runMinutesToMs('2026-12-29', noon))).not.toBeNull();
  });

  it('keeps the chat on a run until some time after its end, then turns to the next', () => {
    const end = plan.at(-1)!.arrives!;
    expect(currentRun(train, runMinutesToMs(RUN, end + 60))).toBe(RUN);
    expect(currentRun(train, runMinutesToMs(RUN, end + 200))).toBe('2026-12-29');
  });
});

describe('Railway map', () => {
  it('has every train on a way that never goes backwards and stays inside the country', () => {
    for (const t of TRAINS) {
      const path = trainPath(t);
      expect(path.length, t.number).toBeGreaterThan(1);
      path.forEach((p, i) => {
        if (i) expect(p.km, `${t.number} at ${p.stationId}`).toBeGreaterThanOrEqual(path[i - 1].km);
        expect(p.lat > 20.5 && p.lat < 26.7 && p.lon > 87.9 && p.lon < 92.8, p.stationId).toBe(true);
      });
    }
  });

  it('places a train between its two stops', () => {
    const [a, b] = [stop('natore'), stop('santahar')];
    const at = positionAt(train, (a.km + b.km) / 2)!;
    const direct = distanceKm(GEO_BY_STATION.get('natore')!, GEO_BY_STATION.get('santahar')!);
    expect(distanceKm(at, GEO_BY_STATION.get('natore')!)).toBeLessThan(direct);
    expect(distanceKm(at, GEO_BY_STATION.get('santahar')!)).toBeLessThan(direct);
  });
});

describe('Day report', () => {
  const [a, b] = [stop('natore'), stop('santahar')];
  /** Leaves Natore 20 minutes late, halts 9 minutes on the way, reaches Santahar and goes on. */
  const track: TrackPoint[] = [];
  let km = a.km;
  for (let at = a.departs! + 15; km < b.km + 6; at++) {
    const halted = at >= a.departs! + 30 && at < a.departs! + 39;
    const moving = at >= a.departs! + 20 && !halted;
    track.push({ at, km, speed: moving ? 60 : 0 });
    if (moving) km += 1;
  }

  it('measures times only where a phone was there', () => {
    const measured = measuredStops(plan, track);
    const natore = measured[plan.indexOf(a)];
    expect(natore.arrived).toBeNull();
    expect(natore.left! - a.departs!).toBeGreaterThanOrEqual(20);
    expect(natore.left! - a.departs!).toBeLessThanOrEqual(22);
    expect(measured[plan.indexOf(b)].arrived).not.toBeNull();
    expect(measured[0]).toEqual({ arrived: null, left: null });
    expect(measured.at(-1)).toEqual({ arrived: null, left: null });
  });

  it('counts halts away from stops and leaves gaps open', () => {
    const report = reportRun(plan, track)!;
    expect(report.halts).toHaveLength(1);
    expect(report.halts[0].minutes).toBe(9);
    expect(report.gaps).toHaveLength(0);
    expect(reportRun(plan, track.filter((_, i) => i < 5 || i > 25))!.gaps).toHaveLength(1);
    expect(reportRun(plan, track.slice(0, 1))).toBeNull();
  });
});
