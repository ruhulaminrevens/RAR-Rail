import { useState } from 'react';
import { getDhakaTodayIso } from '../../../../shared/booking-window';
import { delayAt, plannedStops, reportRun, TRACK_GAP_MIN, TRACK_KEPT_DAYS, type TrackPoint } from '../../../../shared/live-train';
import type { TrainDefinition } from '../../../../shared/types';
import { api } from '../../lib/api';
import { clockAt, delayText, formatDate, formatDuration, stationName } from '../../lib/format';
import { usePolled } from '../../lib/live-data';
import { useUi } from '../../lib/ui';

/** One run of a train as members' phones measured it. */
export function DayReportView({ train }: { train: TrainDefinition }) {
  const { lang, T, online } = useUi();
  const [date, setDate] = useState<string | undefined>();
  const { data } = usePolled(online ? () => api.getDayReport(train.number, date) : null, `${train.number} ${date ?? ''}`, 60_000);

  if (!online) return <p className="card mu">{T('Report দেখতে ইন্টারনেট আর login লাগবে।', 'Reports need the internet and a signed-in account.')}</p>;
  if (!data) return <p className="card mu">{T('লোড হচ্ছে', 'Loading')}</p>;
  const plan = plannedStops(train);
  const report = reportRun(plan, data.track);
  if (!report) {
    return (
      <section className="card">
        <h2>{T('এই ট্রেনের report এখনো নেই', 'No report for this train yet')}</h2>
        <p className="mu">
          {T(
            `কোনো সদস্য ট্রেন থেকে location পাঠালে সেদিনের সময়, গতি আর থামার হিসাব এখানে জমা হয়। ${TRACK_KEPT_DAYS} দিন থাকে।`,
            `When a member shares a location from the train, the times, speed and halts of that day are kept here for ${TRACK_KEPT_DAYS} days.`,
          )}
        </p>
      </section>
    );
  }
  const today = getDhakaTodayIso();
  const nearest = (km: number) => stationName(plan.reduce((a, b) => (Math.abs(b.km - km) < Math.abs(a.km - km) ? b : a)).stationId, lang);
  const ends: Array<[string, number, number]> = [
    [T('প্রথম খবর', 'First news'), report.startAt, report.startKm],
    [T('শেষ খবর', 'Last news'), report.endAt, report.endKm],
  ];
  const halted = report.halts.reduce((sum, h) => sum + h.minutes, 0);
  return (
    <>
      <div className="chips" role="group" aria-label={T('দিন', 'Day')}>
        {data.dates.map((d) => (
          <button key={d} type="button" className={d === data.runDate ? 'chip on' : 'chip'} aria-pressed={d === data.runDate} onClick={() => setDate(d)}>
            {d === today ? T('আজ', 'Today') : formatDate(d, lang)}
          </button>
        ))}
      </div>
      <section className="card">
        <div className="kv">
          {ends.map(([label, at, km]) => {
            const late = delayAt(plan, km, at);
            return (
              <div key={label}>
                <span>
                  {label} · {nearest(km)}
                </span>
                <b>{clockAt(at)}</b>
                <div className={late >= 5 ? 'err sm' : 'mu sm'}>{delayText(late, T)}</div>
              </div>
            );
          })}
        </div>
        <div className="kv">
          {[
            [T('সময়', 'Time'), formatDuration(Math.round(report.endAt - report.startAt), T)],
            [T('দূরত্ব', 'Distance'), T(`${Math.round(report.endKm - report.startKm)} কিমি`, `${Math.round(report.endKm - report.startKm)} km`)],
            [T('গড় গতি', 'Average'), T(`${report.averageSpeed} কিমি/ঘণ্টা`, `${report.averageSpeed} km/h`)],
            [T('সর্বোচ্চ', 'Top'), T(`${report.topSpeed} কিমি/ঘণ্টা`, `${report.topSpeed} km/h`)],
          ].map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <b className="num">{value}</b>
            </div>
          ))}
        </div>
        <p className="mu sm">
          {report.halts.length
            ? T(
                `স্টেশনের বাইরে ${report.halts.length} বার থেমেছে, মোট ${formatDuration(halted, T)}।`,
                `Halted ${report.halts.length} times away from stations, ${formatDuration(halted, T)} in total.`,
              )
            : T('স্টেশনের বাইরে থামার খবর নেই।', 'No halts away from stations were seen.')}
        </p>
      </section>
      <SpeedGraph train={train} track={data.track} halts={report.halts} />
    </>
  );
}

const TOP = 120;

function SpeedGraph({ train, track, halts }: { train: TrainDefinition; track: TrackPoint[]; halts: Array<{ km: number }> }) {
  const { lang, T } = useUi();
  const plan = plannedStops(train);
  const length = plan[plan.length - 1].km;
  let line = '';
  let gaps = '';
  let area = '';
  let open: number | null = null;
  track.forEach((p, i) => {
    const before = track[i - 1];
    const y = (TOP - Math.min(TOP, p.speed ?? before?.speed ?? 0)).toFixed(1);
    const x = p.km.toFixed(1);
    if (!before || p.at - before.at > TRACK_GAP_MIN) {
      if (before) {
        area += `L${before.km.toFixed(1)} ${TOP}Z`;
        gaps += `M${before.km.toFixed(1)} ${TOP / 2}H${x}`;
      }
      line += `M${x} ${y}`;
      area += `M${x} ${TOP}L${x} ${y}`;
      open = p.km;
    } else {
      line += `L${x} ${y}`;
      area += `L${x} ${y}`;
    }
  });
  if (open !== null) area += `L${track[track.length - 1].km.toFixed(1)} ${TOP}Z`;
  const reached = track[track.length - 1].km;
  // Names for the axis: both ends and the stops closest to the quarters
  const names = [0, 0.25, 0.5, 0.75, 1].map((share) => plan.reduce((a, b) => (Math.abs(b.km - length * share) < Math.abs(a.km - length * share) ? b : a)));

  return (
    <section className="card">
      <div className="row sb">
        <h2>{T('পথের গতি', 'Speed along the way')}</h2>
        <span className="mu sm">{T('কিমি/ঘণ্টা', 'km/h')}</span>
      </div>
      <div className="gb">
        {[0, 40, 80, 120].map((v) => (
          <span key={v} className="y" style={{ top: `${100 - (v / TOP) * 100}%` }}>
            {v}
          </span>
        ))}
        <svg viewBox={`0 0 ${length} ${TOP}`} preserveAspectRatio="none" role="img" aria-label={T('পথের গতির graph', 'Graph of the speed along the way')}>
          <path className="g-grid" d={[0.4, 40, 80, TOP - 0.4].map((y) => `M0 ${y}H${length}`).join('')} />
          {reached < length - 5 && <path className="g-ahead" d={`M${reached} 0H${length}V${TOP}H${reached}Z`} />}
          <path className="g-area" d={area} />
          <path className="g-gap" d={gaps} />
          <path className="g-line" d={line} />
        </svg>
        <div className="g-over">
          {plan
            .filter((s) => s.km >= track[0].km - 1 && s.km <= reached + 1)
            .map((s) => (
              <span key={s.stationId} className="sp" style={{ left: `${(s.km / length) * 100}%` }} />
            ))}
          {halts.map((h) => (
            <span key={h.km} className="sp b" style={{ left: `${(h.km / length) * 100}%` }} />
          ))}
        </div>
      </div>
      <div className="gx">
        {[...new Set(names)].map((s) => (
          <span key={s.stationId}>{stationName(s.stationId, lang)}</span>
        ))}
      </div>
      <div className="key">
        <span>
          <i className="st" />
          {T('ট্রেনের স্টেশন', 'Stop')}
        </span>
        <span>
          <i className="l rd" />
          {T('মাঝপথে থেমেছে', 'Halt on the way')}
        </span>
        <span>
          <u />
          {T('location ছিল না', 'No location')}
        </span>
      </div>
    </section>
  );
}
