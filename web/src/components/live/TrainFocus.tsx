import { plannedMoment, plannedStops, runMinutesToMs, type LiveTrain } from '../../../../shared/live-train';
import type { TrainDefinition } from '../../../../shared/types';
import { clockAt, countdown, delayText, formatDuration, stationName, timeAgo } from '../../lib/format';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';

/** What a train is doing at one moment, from a member's phone or from the timetable. */
export interface TrainNow {
  live: LiveTrain | null;
  km: number;
  nextId: string;
  nextAtMs: number;
  /** Set while the train stands at a station by the timetable. */
  standingId: string | null;
  leavesAtMs: number | null;
  /** km/h: measured for a live train, otherwise the average between two stops. */
  speed: number | null;
}

const clockOf = (ms: number): string => clockAt(Math.floor(ms / 60_000) + 360);

export function trainNow(train: TrainDefinition, live: LiveTrain | null, at: number): TrainNow | null {
  if (live) {
    const plan = plannedStops(train);
    const next = plan.find((s) => s.km > live.km) ?? plan[plan.length - 1];
    return {
      live,
      km: live.km,
      nextId: next.stationId,
      nextAtMs: runMinutesToMs(live.runDate, (next.arrives ?? next.departs!) + Math.max(0, live.delay)),
      standingId: null,
      leavesAtMs: null,
      speed: live.speed,
    };
  }
  const m = plannedMoment(train, at);
  return (
    m && {
      live: null,
      km: m.km,
      nextId: m.next.stationId,
      nextAtMs: m.nextAtMs,
      standingId: m.standing?.stationId ?? null,
      leavesAtMs: m.leavesAtMs,
      speed: m.speed,
    }
  );
}

/** The next stop with a running countdown, the way as a line with every stop, and three numbers. */
export function TrainProgress({ train, state, at }: { train: TrainDefinition; state: TrainNow; at: number }) {
  const { lang, T } = useUi();
  const plan = plannedStops(train);
  const lastKm = plan[plan.length - 1].km;
  const { live, km, standingId, leavesAtMs, nextId, nextAtMs, speed } = state;
  const share = Math.min(100, (km / lastKm) * 100);
  const standing = standingId !== null && leavesAtMs !== null;
  const due = standing ? leavesAtMs : nextAtMs;
  return (
    <div className="toph">
      <div className="net">
        <div className="tf-next">
          <span className="gr">
            <span className="mu sm">{standing ? T('স্টেশনে দাঁড়িয়ে', 'Standing at') : T('পরের স্টেশন', 'Next stop')}</span>
            <b className="tf-st">{stationName(standing ? standingId : nextId, lang)}</b>
          </span>
          <span className="tf-cd">
            <b className="num">{due > at ? countdown(due - at, T) : T('এখনই', 'now')}</b>
            <span className="mu sm num">
              {standing ? T(`ছাড়বে ${clockOf(due)}`, `leaves ${clockOf(due)}`) : T(`পৌঁছাবে ${clockOf(due)}`, `arrives ${clockOf(due)}`)}
            </span>
          </span>
        </div>
        <div className="trk stops" aria-hidden="true">
          <i style={{ width: `${share}%` }} />
          {plan.map((s) => (
            <u key={s.stationId} className={s.km <= km ? 'dn' : ''} style={{ left: `${(s.km / lastKm) * 100}%` }} />
          ))}
          <em style={{ left: `${share}%` }}>
            <Icon name="train" size={18} />
          </em>
        </div>
        <div className="row sb sm mu">
          <span>{stationName(plan[0].stationId, lang)}</span>
          <span>{stationName(plan[plan.length - 1].stationId, lang)}</span>
        </div>
        <div className="row sb">
          {live ? (
            <>
              <span className={live.delay >= 5 ? 'tag a' : 'tag g'}>{delayText(live.delay, T)}</span>
              <span className="pin">
                <span className="pulse" />
                {timeAgo(live.seenAt, T)}
              </span>
            </>
          ) : (
            <span className="mu sm">{T('সময়সূচির হিসাব। দেরি থাকলে ট্রেন আরও পেছনে।', 'Worked out from the timetable. A late train is further back.')}</span>
          )}
        </div>
      </div>
      <div className="st3">
        <div>
          <b className="num">{speed === null ? '–' : Math.round(speed)}</b>
          <span>{live ? T('কিমি/ঘণ্টা', 'km/h') : T('গড় কিমি/ঘণ্টা', 'km/h average')}</span>
        </div>
        <div>
          <b className="num">{Math.max(0, Math.round(lastKm - km))}</b>
          <span>{T('কিমি বাকি', 'km to go')}</span>
        </div>
        <div>
          <b className="num">{clockAt((plan[plan.length - 1].arrives ?? 0) + Math.max(0, live?.delay ?? 0))}</b>
          <span>{T('শেষ স্টেশনে', 'last stop')}</span>
        </div>
      </div>
    </div>
  );
}

/** One train of the list: where to, and how long until it is there. */
export function TrainRow({ train, name, state, at, picked, onPick }: { train: TrainDefinition; name: string; state: TrainNow; at: number; picked: boolean; onPick: () => void }) {
  const { lang, T } = useUi();
  const { live, km, standingId, leavesAtMs, nextId, nextAtMs } = state;
  const standing = standingId !== null && leavesAtMs !== null;
  const minutes = Math.max(0, Math.ceil(((standing ? leavesAtMs : nextAtMs) - at) / 60_000));
  const lastKm = train.stops[train.stops.length - 1].distanceKm;
  return (
    <button type="button" className={picked ? 'tr on' : 'tr'} aria-pressed={picked} onClick={onPick}>
      <span className={live ? 'no lv' : 'no'}>{train.number}</span>
      <span className="gr">
        <b>{name}</b>
        <span className="mu sm">
          {standing
            ? T(`${stationName(standingId, lang)} স্টেশনে দাঁড়িয়ে`, `At ${stationName(standingId, lang)}`)
            : T(`পরের স্টেশন ${stationName(nextId, lang)}`, `Next ${stationName(nextId, lang)}`)}
          {live && `, ${delayText(live.delay, T)}`}
        </span>
      </span>
      <span className="tr-t">
        <b className="num">{minutes < 60 ? T(`${minutes} মিনিট`, `${minutes} min`) : formatDuration(minutes, T)}</b>
        <span className="mu sm">{standing ? T('পর ছাড়বে', 'to leave') : clockOf(nextAtMs)}</span>
      </span>
      <i style={{ width: `${(km / lastKm) * 100}%` }} />
    </button>
  );
}
