import { useMemo, useState } from 'react';
import { TRAIN_BY_NUMBER } from '../../../../shared/br-data';
import { formatClock } from '../../../../shared/clock';
import type { LiveTrain } from '../../../../shared/live-train';
import { getStationBoardEntries, type StationBoardEntry } from '../../../../shared/station-board';
import { clockAt, delayText, formatDuration, stationName, stationOptions, trainName } from '../../lib/format';
import { useUi } from '../../lib/ui';
import { Seg } from '../fields';
import { Pick } from '../Pick';

/** Rows under the "now" line, and how many of the latest passed trains stay above it. */
const COMING_SHOWN = 8;
const PASSED_SHOWN = 2;
/** With few trains to come, more of the passed ones fill the board. */
const ROWS_AT_LEAST = 4;
const PASSED_AFTER_MIN = 3;

interface Row {
  entry: StationBoardEntry;
  live: LiveTrain | null;
  /** Minutes from now, with the delay of a live train. */
  due: number;
  planned: string;
}

function dhakaTime(nowMs: number) {
  const d = new Date(nowMs + 6 * 60 * 60 * 1000);
  return { minutes: d.getUTCHours() * 60 + d.getUTCMinutes(), dow: d.getUTCDay() };
}

/** All trains of one station around now. A train somebody reports shows its real delay. */
export function StationBoard({ first, lives, nowMs, onOpen }: { first: string; lives: LiveTrain[]; nowMs: number; onOpen: (train: string) => void }) {
  const { lang, T } = useUi();
  const [stationId, setStationId] = useState(first);
  const [windowMinutes, setWindowMinutes] = useState(180);
  const [showAll, setShowAll] = useState(false);
  const { minutes, dow } = dhakaTime(nowMs);

  const rows = useMemo(
    () =>
      getStationBoardEntries(stationId, minutes, dow, windowMinutes)
        .map((entry): Row => {
          const live = lives.find((l) => l.trainNumber === entry.trainNumber) ?? null;
          const stop = TRAIN_BY_NUMBER[entry.trainNumber].stops.find((s) => s.stationId === stationId)!;
          // The delay belongs to this stop only while the train has not passed it
          const coming = live !== null && live.km < stop.distanceKm && !entry.isOffDay;
          return { entry, live: coming ? live : null, due: entry.deltaMinutes + (coming ? Math.max(0, live.delay) : 0), planned: entry.departure ?? entry.arrival! };
        })
        .sort((a, b) => a.due - b.due),
    [stationId, minutes, dow, windowMinutes, lives],
  );
  const passed = rows.filter((r) => r.due < -PASSED_AFTER_MIN);
  const coming = rows.filter((r) => r.due >= -PASSED_AFTER_MIN);
  const above = showAll ? passed : passed.slice(-Math.max(PASSED_SHOWN, ROWS_AT_LEAST - coming.length));
  const below = showAll ? coming : coming.slice(0, COMING_SHOWN);
  const hidden = rows.length - above.length - below.length;

  const line = (row: Row) => <BoardRow key={row.entry.trainNumber} row={row} time={clockAt(minutes + row.due)} onOpen={onOpen} />;
  return (
    <section className="card grow bd">
      <Pick kind="station" label={T('স্টেশন', 'Station')} placeholder={T('স্টেশন বাছুন', 'Choose a station')} value={stationId} options={stationOptions(lang)} onChange={setStationId} />
      <Seg
        label={T('সময়সীমা', 'Time range')}
        value={windowMinutes}
        options={[
          [60, T('±1 ঘণ্টা', '±1 hour')],
          [180, T('±3 ঘণ্টা', '±3 hours')],
          [720, T('সারাদিন', 'Full day')],
        ]}
        onChange={setWindowMinutes}
      />
      {rows.length === 0 ? (
        <p className="mu">
          {T('এই সময়সীমায় কোনো নির্ধারিত ট্রেন নেই। ±3 ঘণ্টা বা সারাদিন বেছে দেখুন।', 'No scheduled train in this range. Try ±3 hours or the full day.')}
        </p>
      ) : (
        <div className="bd-r">
          {above.map(line)}
          <div className="nowl">{T(`এখন ${clockAt(minutes)}`, `Now ${clockAt(minutes)}`)}</div>
          {below.map(line)}
        </div>
      )}
      {(hidden > 0 || showAll) && (
        <button type="button" className="b2" onClick={() => setShowAll(!showAll)}>
          {showAll ? T('কম দেখান', 'Show fewer') : T(`আরও ${hidden}টি ট্রেন দেখুন`, `Show ${hidden} more`)}
        </button>
      )}
      <p className="mu sm">
        {T(
          'সময় সময়সূচি থেকে। কেউ location পাঠালে সেই ট্রেনের দেরিও যোগ হয়।',
          'Times are from the timetable. When someone shares a location, the delay of that train is added.',
        )}
      </p>
    </section>
  );
}

function BoardRow({ row, time, onOpen }: { row: Row; time: string; onOpen: (train: string) => void }) {
  const { lang, T } = useUi();
  const { entry, live, due, planned } = row;
  const train = TRAIN_BY_NUMBER[entry.trainNumber];
  const { stops } = train;
  const gap = formatDuration(Math.abs(due), T);
  const when = Math.abs(due) < 1 ? T('এখনই', 'now') : due < 0 ? T(`${gap} আগে`, `${gap} ago`) : T(`${gap} পর`, `in ${gap}`);
  let tag: [string, string];
  if (entry.isOffDay) tag = ['tag r', T('আজ বন্ধ', 'Off today')];
  else if (live) tag = [live.delay >= 5 ? 'tag a' : 'tag g', `Live, ${delayText(live.delay, T)}`];
  else if (Math.abs(due) <= PASSED_AFTER_MIN) tag = ['tag a', T('স্টেশনে', 'Due now')];
  else tag = ['tag', T('সময়সূচি', 'Timetable')];
  return (
    <button type="button" className={due < -PASSED_AFTER_MIN || entry.isOffDay ? 'br pa' : 'br'} onClick={() => onOpen(entry.trainNumber)}>
      <span>
        <b className="h num">{time}</b>
        <span className="mu sm">{live && live.delay >= 5 ? T(`ছিল ${formatClock(planned)}`, `was ${formatClock(planned)}`) : when}</span>
      </span>
      <span className="gr">
        <b>
          {trainName(train, lang)} ({entry.trainNumber})
        </b>
        <span className="mu sm">
          {stationName(stops[0].stationId, lang)} → {stationName(stops[stops.length - 1].stationId, lang)}
          {entry.arrival && entry.departure && entry.arrival !== entry.departure && T(` · পৌঁছায় ${formatClock(entry.arrival)}`, ` · arrives ${formatClock(entry.arrival)}`)}
          {!entry.departure && T(' · শেষ স্টেশন', ' · last stop')}
        </span>
      </span>
      <span className={tag[0]}>{tag[1]}</span>
    </button>
  );
}
