import { useState } from 'react';
import { STATION_BY_ID } from '../../../../shared/br-data';
import { measuredStops, plannedStops, type LiveTrain, type TrackPoint } from '../../../../shared/live-train';
import { trainPath } from '../../../../shared/rail-map';
import type { TrainDefinition } from '../../../../shared/types';
import { clockAt, formatDuration, stationName } from '../../lib/format';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';

const LATE_FROM_MIN = 5;

/** Every stop with the planned times, the measured ones where a phone was there, and what to expect ahead. */
export function TrainStops({
  train,
  live,
  track,
  km,
  minutes,
  className,
}: {
  train: TrainDefinition;
  live: LiveTrain | null;
  track: TrackPoint[];
  /** Where the train is, or would be by the timetable; null when no run is under way. */
  km: number | null;
  /** Now, in minutes of this run. */
  minutes: number;
  className: string;
}) {
  const { lang, T } = useUi();
  const [withPassed, setWithPassed] = useState(false);
  const plan = plannedStops(train);
  const measured = measuredStops(plan, track);
  const next = km === null ? -1 : plan.findIndex((s) => s.km > km);
  const late = Math.max(0, live?.delay ?? 0);
  const between = withPassed ? trainPath(train).filter((p) => STATION_BY_ID[p.stationId] && !plan.some((s) => s.stationId === p.stationId)) : [];
  const passesAny = trainPath(train).filter((p) => p.stationId).length > plan.length;

  const time = (planned: number | null, real: number | null) => (
    <span className="tm">
      {planned === null ? '–' : clockAt(planned)}
      {real !== null && planned !== null && <b className={real - planned < LATE_FROM_MIN ? 'ok' : ''}>{clockAt(real)}</b>}
    </span>
  );

  return (
    <section className={className}>
      <div className="hd4">
        <span>{T('স্টেশন', 'Station')}</span>
        <span>{T('পৌঁছায়', 'Arrives')}</span>
        <span>{T('ছাড়ে', 'Leaves')}</span>
      </div>
      <div className="sl">
        {plan.map((stop, i) => {
          const done = km !== null && stop.km <= km;
          const due = (stop.arrives ?? stop.departs!) + late;
          return (
            <div key={stop.stationId} className="sl">
              {between
                .filter((p) => p.km < stop.km && p.km > (plan[i - 1]?.km ?? -1))
                .map((p) => (
                  <div key={p.stationId} className={km !== null && p.km <= km ? 'sr ps dn' : 'sr ps'}>
                    <i />
                    <span>{T(`${stationName(p.stationId, lang)} · থামে না`, `${stationName(p.stationId, lang)} · no stop`)}</span>
                  </div>
                ))}
              {i === next && km !== null && (
                <div className="here">
                  <em>
                    <Icon name="train" size={17} />
                  </em>
                  {live
                    ? T(`এখানে ছিল, ${stationName(stop.stationId, lang)} ${Math.max(1, Math.round(stop.km - km))} কিমি দূরে`, `Last seen here, ${Math.max(1, Math.round(stop.km - km))} km before ${stationName(stop.stationId, lang)}`)
                    : T('সময়মতো চললে এখন এখানে', 'Here now if on time')}
                </div>
              )}
              <div className={`sr${done ? ' dn' : ''}${live && i === next ? ' nx' : ''}${i === 0 ? ' first' : ''}${i === plan.length - 1 ? ' last' : ''}`}>
                <i />
                <div>
                  <b>{stationName(stop.stationId, lang)}</b>
                  <div className="mu sm">{T(`${stop.km} কিমি`, `${stop.km} km`)}</div>
                  {km !== null && !done && (
                    <span className="eta">
                      {!live
                        ? T(`${formatDuration(Math.max(1, Math.round(due - minutes)), T)} পর`, `in ${formatDuration(Math.max(1, Math.round(due - minutes)), T)}`)
                        : due >= minutes
                        ? T(`আসবে ${clockAt(due)} · ${formatDuration(Math.round(due - minutes), T)} পর`, `Expected ${clockAt(due)} · in ${formatDuration(Math.round(due - minutes), T)}`)
                        : T('যেকোনো সময় আসবে', 'Expected any moment')}
                    </span>
                  )}
                </div>
                {time(stop.arrives, measured[i].arrived)}
                {time(stop.departs, measured[i].left)}
              </div>
            </div>
          );
        })}
      </div>
      {passesAny && (
        <button type="button" className="b2" onClick={() => setWithPassed(!withPassed)}>
          {withPassed ? T('না-থামা স্টেশন লুকান', 'Hide stations without a stop') : T('না-থামা স্টেশনও দেখান', 'Show stations without a stop')}
        </button>
      )}
    </section>
  );
}
