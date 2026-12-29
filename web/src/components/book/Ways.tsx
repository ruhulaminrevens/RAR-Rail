import { useMemo, useState } from 'react';
import { addDaysToIsoDate, buildOfficialPortalUrl } from '../../../../shared/booking-window';
import { formatFare, STATION_BY_ID } from '../../../../shared/br-data';
import { formatClock } from '../../../../shared/clock';
import { SEAT_COUNT_TTL_MS, type SeatCounts } from '../../../../shared/extension-link';
import { planSplitJourney } from '../../../../shared/planner';
import { getLegTimes } from '../../../../shared/rail-facts';
import { parseExtensionSnapshot } from '../../../../shared/snapshot';
import type { SeatClassCode, SeatObservation, TrainDefinition, TrainStop } from '../../../../shared/types';
import { peoplePerId, wayFare } from '../../lib/booking';
import { formatDuration, stationName } from '../../lib/format';
import { useUi } from '../../lib/ui';
import { Area } from '../fields';
import { Icon } from '../Icon';

export interface SeatCount {
  count: number;
  at: number;
}
export type SeatBook = Record<string, SeatCount>;

const HUBS_SHOWN = 2;

export const countKey = (date: string, train: string, cls: string, from: string, to: string) => [date, train, cls, from, to].join('|');

/** What the extension sent for searches on the portal, in the same form as counts typed by hand. */
export function countsFromExtension(received: SeatCounts[]): SeatBook {
  const book: SeatBook = {};
  for (const c of received) {
    for (const row of c.rows) book[countKey(c.date, row.train, row.classCode, c.fromId, c.toId)] = { count: row.count, at: c.at };
  }
  return book;
}

/**
 * Every way to make the journey on one train: direct, or broken at a station on the way. Each part is drawn as long
 * as it takes, and holds the number of free seats once that is known.
 */
export function Ways({
  train,
  cls,
  hub,
  book,
  onHub,
  onCounts,
}: {
  train: TrainDefinition;
  cls: SeatClassCode;
  hub: string | null;
  book: SeatBook;
  onHub: (hub: string | null) => void;
  onCounts: (counts: SeatBook) => void;
}) {
  const { lang, T, trip, say } = useUi();
  const [all, setAll] = useState(false);
  const [json, setJson] = useState('');
  const start = train.stops.find((s) => s.stationId === trip.from)!;
  const end = train.stops.find((s) => s.stationId === trip.to)!;
  const minutes = (a: TrainStop, b: TrainStop) => getLegTimes(train, a.stationId, b.stationId)?.minutes ?? 1;

  const hubs = useMemo(() => {
    const rank = (s: TrainStop) => (train.priorityHubIds.includes(s.stationId) ? 0 : 1);
    return train.stops.filter((s) => s.seq > start.seq && s.seq < end.seq).sort((a, b) => rank(a) - rank(b) || a.seq - b.seq);
  }, [train, start, end]);
  const shown = all ? hubs : hubs.filter((h, i) => i < HUBS_SHOWN || h.stationId === hub);

  const keyOf = (a: TrainStop, b: TrainStop) => countKey(trip.date, train.number, cls, a.stationId, b.stationId);
  const observations: SeatObservation[] = train.stops.flatMap((a) =>
    train.stops.flatMap((b) => {
      const known = book[keyOf(a, b)];
      if (!known) return [];
      return [
        {
          fromSeq: a.seq,
          toSeq: b.seq,
          classCode: cls,
          state: 'KNOWN' as const,
          count: known.count,
          observedAt: new Date(known.at).toISOString(),
          validUntil: new Date(known.at + SEAT_COUNT_TTL_MS).toISOString(),
          source: 'manual' as const,
        },
      ];
    }),
  );
  const plan = planSplitJourney({
    train,
    fromStationId: trip.from,
    toStationId: trip.to,
    boardingDateIso: trip.date,
    classCode: cls,
    requiredSeats: trip.seats,
    observations,
  });
  const best = plan.bestCandidate ? (plan.bestCandidate.hubStation?.id ?? 'direct') : null;

  function setCount(key: string, typed: string) {
    const next = { ...book };
    if (typed === '') delete next[key];
    else next[key] = { count: Math.max(0, Math.min(999, Math.floor(Number(typed)))), at: Date.now() };
    onCounts(next);
  }

  function importJson() {
    const res = parseExtensionSnapshot(json);
    const from = TRAIN_STOPS(train);
    if (!res.ok || (res.trainNumber && res.trainNumber !== train.number)) {
      say(
        res.error?.startsWith('SECURITY_REJECTED_FIELD')
          ? T('এতে login বা ব্যক্তিগত তথ্য আছে, তাই নেওয়া হয়নি।', 'It holds login or private data, so it was refused.')
          : T('JSON ঠিক নেই, বা অন্য ট্রেনের।', 'This JSON is not valid, or is for another train.'),
      );
      return;
    }
    const next = { ...book };
    for (const obs of res.observations) {
      const a = from.get(obs.fromSeq);
      const b = from.get(obs.toSeq);
      if (!a || !b || obs.state !== 'KNOWN' || obs.count === null) continue;
      next[countKey(res.boardingDate ?? trip.date, train.number, obs.classCode, a, b)] = { count: obs.count, at: obs.observedAt ? Date.parse(obs.observedAt) : Date.now() };
    }
    onCounts(next);
    setJson('');
    say(T(`${res.importedCount}টি অংশের সিট-সংখ্যা বসেছে।`, `Seat counts loaded for ${res.importedCount} parts.`));
  }

  const way = (via: TrainStop | null) => {
    const id = via?.stationId ?? null;
    const legs = via ? [[start, via], [via, end]] : [[start, end]];
    const fare = wayFare(train, [trip.from, ...(id ? [id] : []), trip.to], cls);
    const ids = peoplePerId(trip.seats, legs.length).length;
    const on = hub === id;
    return (
      <div key={id ?? 'direct'} className={on ? 'wy on' : 'wy'}>
        <button type="button" className="wy-h" aria-pressed={on} onClick={() => onHub(id)}>
          <i />
          <span className="gr">
            <b>{via ? T(`${stationName(via.stationId, 'bn')} হয়ে`, `Via ${stationName(via.stationId, 'en')}`) : T('সরাসরি', 'Direct')}</b>{' '}
            <span className="mu sm wy-n">{via ? T('2 টিকিট', '2 tickets') : T('1 টিকিট', '1 ticket')}</span>
            {best === (id ?? 'direct') && <span className="tag g">{T('সিট আছে', 'Seats free')}</span>}
          </span>
          <span className="wy-f">
            <b>{formatFare(fare)}</b> <span className="mu sm">{T(`জনে · ${ids} ID`, `each · ${ids} ${ids === 1 ? 'ID' : 'IDs'}`)}</span>
          </span>
        </button>
        <div className="wy-l">
          {legs.map(([a, b]) => {
            const key = keyOf(a, b);
            const known = book[key];
            const old = known && Date.now() - known.at > SEAT_COUNT_TTL_MS;
            const look = !known || old ? '' : known.count >= trip.seats ? ' ok' : known.count > 0 ? ' few' : ' none';
            const name = `${stationName(a.stationId, lang)} → ${stationName(b.stationId, lang)}`;
            const day = Math.max(0, a.dayOffset - start.dayOffset);
            return (
              <div key={key} className={`wy-s${look}`} style={{ flexGrow: minutes(a, b) }}>
                <input
                  id={`seats-${key}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder={T('সিট', 'Seats')}
                  title={old ? T('15 মিনিটের বেশি পুরোনো', 'Older than 15 minutes') : undefined}
                  aria-label={T(`${name}, খালি সিট`, `${name}, free seats`)}
                  value={known ? known.count : ''}
                  onChange={(e) => setCount(key, e.target.value)}
                />
                <a
                  href={buildOfficialPortalUrl(STATION_BY_ID[a.stationId], STATION_BY_ID[b.stationId], addDaysToIsoDate(trip.date, day), cls)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={T(`${name}, পোর্টালে দেখুন`, `${name}, check on the portal`)}
                >
                  <Icon name="external" size={16} />
                </a>
              </div>
            );
          })}
        </div>
        {via && (
          <div className="wy-t mu sm">
            <span style={{ flexGrow: minutes(start, via) }}>{formatDuration(minutes(start, via), T)}</span>
            <span style={{ flexGrow: minutes(via, end) }}>
              {formatClock(via.arrival ?? via.departure)} · {formatDuration(minutes(via, end), T)}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div id="ways" className="wys">
      {way(null)}
      {shown.map(way)}
      {hubs.length > shown.length && (
        <button type="button" className="b3 wys-m" onClick={() => setAll(true)}>
          {T(`আরও ${hubs.length - shown.length}টি স্টেশনে ভেঙে দেখুন`, `Break at ${hubs.length - shown.length} more stations`)}
        </button>
      )}
      {plan.status === 'NO_PATH' && <p className="err sm">{T(`এই ট্রেনে ${trip.seats} জনের পথ নেই। অন্য ট্রেন বা class দেখুন।`, `No way for ${trip.seats} on this train. Try another train or class.`)}</p>}
      <details className="fold sm">
        <summary>{T('সিট-সংখ্যা কোথা থেকে আসে', 'Where the seat numbers come from')}</summary>
        <div className="net">
          <p className="mu">
            {T(
              'Extension-এ portal-এর Search চালালে সংখ্যা নিজে বসে। Extension না থাকলে পাশের link-এ দেখে ঘরে লিখুন। 15 মিনিট পরে সংখ্যা পুরোনো ধরা হয়, আর ফাঁকা ঘর মানে অজানা, "সিট নেই" নয়।',
              'With the extension, a search on the portal fills them in. Without it, open the link and type what you see. After 15 minutes a number counts as old. An empty box means unknown, not “no seats”.',
            )}
          </p>
          <Area label="Snapshot JSON" value={json} onChange={setJson} />
          <button type="button" className="b2" disabled={!json.trim()} onClick={importJson}>
            {T('JSON থেকে বসান', 'Load from JSON')}
          </button>
        </div>
      </details>
    </div>
  );
}

const TRAIN_STOPS = (train: TrainDefinition) => new Map(train.stops.map((s) => [s.seq, s.stationId]));
