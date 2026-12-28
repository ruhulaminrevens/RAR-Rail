import { useMemo, useState } from 'react';
import { addDaysToIsoDate, buildOfficialPortalUrl, getDhakaTodayIso } from '../../../shared/booking-window';
import { findTrainsBetween, formatFare, quoteFare, STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { formatClock } from '../../../shared/clock';
import { calculateTicketNeed, isValidTrainRoute, MAX_TICKETS_PER_ID, planSplitJourney, resolveOriginDateForBoarding } from '../../../shared/planner';
import { SEAT_COUNT_TTL_MS, type SeatCounts } from '../../../shared/extension-link';
import { getLegTimes } from '../../../shared/rail-facts';
import { makeSampleExtensionSnapshot, parseExtensionSnapshot } from '../../../shared/snapshot';
import type { ObservationState, PlannerResult, SeatClassCode, SeatObservation, TrainDefinition, TrainStop } from '../../../shared/types';
import { Area, Inp, Seg, Sel } from '../components/fields';
import { Icon } from '../components/Icon';
import { Pick, Star } from '../components/Pick';
import { classOptions, formatDate, formatDuration, stationName, stopOptions, trainLabel, trainName, trainOptions } from '../lib/format';
import { loadLastTrain, loadSeatCounts, saveLastTrain } from '../lib/storage';
import { remember } from '../lib/trains';
import { useUi, type Jump } from '../lib/ui';

interface CellDraft {
  state: ObservationState;
  count: number;
  observedAt?: string | null;
  validUntil?: string | null;
  source?: 'manual' | 'extension';
}

const pairKey = (from: TrainStop, to: TrainStop) => `${from.seq}->${to.seq}`;

/** Counts sent by an extension for this train, date and class, one entry per part of the journey. */
function receivedDrafts(received: SeatCounts[], train: TrainDefinition, date: string, classCode: SeatClassCode): Record<string, CellDraft> {
  const drafts: Record<string, CellDraft> = {};
  for (const counts of received) {
    const row = counts.rows.find((r) => r.train === train.number && r.classCode === classCode);
    const from = train.stops.find((s) => s.stationId === counts.fromId);
    const to = train.stops.find((s) => s.stationId === counts.toId);
    if (counts.date !== date || !row || !from || !to) continue;
    drafts[pairKey(from, to)] = {
      state: 'KNOWN',
      count: row.count,
      observedAt: new Date(counts.at).toISOString(),
      validUntil: new Date(counts.at + SEAT_COUNT_TTL_MS).toISOString(),
      source: 'extension',
    };
  }
  return drafts;
}

const dhakaClock = (at: number) => new Date(at + 6 * 60 * 60 * 1000).toISOString().slice(11, 16);

const classOn = (train: TrainDefinition, wanted: SeatClassCode) => (train.classes.includes(wanted) ? wanted : train.classes[0]);

/** The matrix needs a train, so it is asked for first when none was passed on or looked at before. */
export function SplitMatrixPage({ jump }: { jump: Jump }) {
  const { lang, T, trip } = useUi();
  const [picked, setPicked] = useState(() => jump.train ?? loadLastTrain());
  const train = TRAIN_BY_NUMBER[picked];
  if (train) {
    const onTrip = !jump.from && !jump.to && isValidTrainRoute(train, trip.from, trip.to);
    const route = onTrip ? { from: trip.from, to: trip.to } : {};
    return <SplitMatrix start={train} jump={{ date: trip.date, cls: trip.cls, seats: trip.seats, ...route, ...jump }} />;
  }
  const open = (number: string) => {
    saveLastTrain(number);
    remember('train', number);
    setPicked(number);
  };
  const onRoute = findTrainsBetween(trip.from, trip.to)
    .flatMap((option) => {
      const leg = getLegTimes(option, trip.from, trip.to);
      return leg ? [{ option, leg }] : [];
    })
    .sort((a, b) => a.leg.departure.localeCompare(b.leg.departure));
  return (
    <>
      <PageHead />
      <section className="card">
        <h2>{T('কোন ট্রেনে যাবেন', 'Which train')}</h2>
        <Pick
          kind="train"
          label={T('ট্রেন', 'Train')}
          placeholder={T('ট্রেন বাছুন', 'Choose a train')}
          value=""
          options={trainOptions(lang, trip.from, trip.to)}
          onChange={open}
        />
        {onRoute.length > 0 && (
          <div>
            <p className="mu sm">
              {T(
                `${stationName(trip.from, 'bn')} → ${stationName(trip.to, 'bn')}: ${onRoute.length}টি ট্রেন`,
                `${stationName(trip.from, 'en')} → ${stationName(trip.to, 'en')}: ${onRoute.length} trains`,
              )}
            </p>
            <div className="routes">
              {onRoute.map(({ option, leg }) => (
                <div key={option.number} className="li fav">
                  <button type="button" className="gr" onClick={() => open(option.number)}>
                    <b>
                      {option.number} · {trainName(option, lang)}
                    </b>
                    <span className="mu sm">
                      {formatClock(leg.departure)} → {formatClock(leg.arrival)} · {formatDuration(leg.minutes, T)}
                    </span>
                  </button>
                  <Star number={option.number} />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}

function PageHead() {
  const { T } = useUi();
  return (
    <div className="ph">
      <h1>{T('ব্রেক জার্নি ও স্প্লিট ম্যাট্রিক্স', 'Split journey matrix')}</h1>
      <p className="mu">
        {T(
          'সরাসরি সিট না থাকলে মাঝপথের বড় স্টেশন ধরে দুই টিকিটে যাওয়ার পথ। একই ট্রেন, দুটি অংশ।',
          'When direct seats are gone, travel on two tickets through a big station on the way. Same train, two parts.',
        )}
      </p>
    </div>
  );
}

function SplitMatrix({ start, jump }: { start: TrainDefinition; jump: Jump }) {
  const { lang, T } = useUi();
  const [trainNumber, setTrainNumber] = useState(start.number);
  const train = TRAIN_BY_NUMBER[trainNumber] ?? start;
  const [fromId, setFromId] = useState(jump.from ?? train.stops[0].stationId);
  const [toId, setToId] = useState(jump.to ?? train.stops[train.stops.length - 1].stationId);
  const [boardingDate, setBoardingDate] = useState(() => jump.date ?? addDaysToIsoDate(getDhakaTodayIso(), 7));
  const [wantedClass, setWantedClass] = useState<SeatClassCode>(jump.cls ?? 'SNIGDHA');
  const [qty, setQty] = useState(jump.seats ?? 4);
  const classCode = classOn(train, wantedClass);

  // Seat counts entered by hand or imported, keyed by "fromSeq->toSeq"
  const [received] = useState(loadSeatCounts);
  const [drafts, setDrafts] = useState(() => receivedDrafts(received, train, boardingDate, classCode));
  const [sample, setSample] = useState(false);
  const [snapshotJson, setSnapshotJson] = useState('');
  const [importResult, setImportResult] = useState<{ ok: boolean; text: string } | null>(null);

  const fromStop = train.stops.find((s) => s.stationId === fromId) ?? train.stops[0];
  const toStop = train.stops.find((s) => s.stationId === toId) ?? train.stops[train.stops.length - 1];
  const validRoute = fromStop.seq < toStop.seq;

  const onRoute = received.find((c) => c.fromId === fromStop.stationId && c.toId === toStop.stationId && c.date === boardingDate);

  // Main hubs first, then the other stops in travel order
  const middleStops = useMemo(() => {
    const isHub = (s: TrainStop) => (train.priorityHubIds.includes(s.stationId) ? 0 : 1);
    return train.stops
      .filter((s) => s.seq > fromStop.seq && s.seq < toStop.seq)
      .sort((a, b) => isHub(a) - isHub(b) || a.seq - b.seq);
  }, [train, fromStop, toStop]);

  function clearSeats(nextTrain = train, date = boardingDate, wanted = wantedClass) {
    setDrafts(receivedDrafts(received, nextTrain, date, classOn(nextTrain, wanted)));
    setSample(false);
  }

  function changeTrain(number: string, wanted = wantedClass) {
    const next = TRAIN_BY_NUMBER[number];
    if (!next) return;
    saveLastTrain(number);
    setTrainNumber(number);
    setWantedClass(wanted);
    clearSeats(next, boardingDate, wanted);
    const has = (id: string) => next.stops.findIndex((s) => s.stationId === id);
    if (has(fromId) === -1 || has(toId) <= has(fromId)) {
      setFromId(next.stops[0].stationId);
      setToId(next.stops[next.stops.length - 1].stationId);
    }
  }

  function importSnapshot() {
    const res = parseExtensionSnapshot(snapshotJson);
    if (!res.ok) {
      setImportResult({
        ok: false,
        text: res.error?.startsWith('SECURITY_REJECTED_FIELD')
          ? T(
              'এই JSON-এ ব্যক্তিগত বা login তথ্য আছে, তাই নেওয়া হয়নি। শুধু সিট-সংখ্যা কপি করুন।',
              'This JSON contains private or login data, so it was refused. Copy only the seat counts.',
            )
          : T('JSON ঠিক নেই। আবার কপি করে পেস্ট করুন।', 'This JSON is not valid. Copy and paste it again.'),
      });
      return;
    }
    const next: Record<string, CellDraft> = {};
    for (const obs of res.observations) {
      next[`${obs.fromSeq}->${obs.toSeq}`] = {
        state: obs.state,
        count: obs.count ?? 0,
        observedAt: obs.observedAt,
        validUntil: obs.validUntil,
        source: 'extension',
      };
    }
    if (res.trainNumber) changeTrain(res.trainNumber);
    if (res.boardingDate) setBoardingDate(res.boardingDate);
    if (res.classCode) setWantedClass(res.classCode);
    setDrafts(next);
    setSample(false);
    setImportResult({
      ok: true,
      text: T(`${res.importedCount}টি অংশের সিট-সংখ্যা বসেছে।`, `Seat counts loaded for ${res.importedCount} segments.`),
    });
  }

  function loadDemo() {
    const next: Record<string, CellDraft> = { [pairKey(fromStop, toStop)]: { state: 'KNOWN', count: 1 } };
    const counts = [
      [6, 4],
      [3, 5],
    ];
    middleStops.slice(0, 2).forEach((hub, i) => {
      next[pairKey(fromStop, hub)] = { state: 'KNOWN', count: counts[i][0] };
      next[pairKey(hub, toStop)] = { state: 'KNOWN', count: counts[i][1] };
    });
    setDrafts(next);
    setSample(true);
  }

  function updateCell(key: string, patch: Partial<CellDraft>) {
    // A count typed by hand is a new observation, so the imported time no longer applies.
    setDrafts((prev) => ({ ...prev, [key]: { state: prev[key]?.state ?? 'UNKNOWN', count: prev[key]?.count ?? 0, ...patch } }));
  }

  const observations: SeatObservation[] = useMemo(() => {
    const observedAt = new Date().toISOString();
    const validUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    return Object.entries(drafts).map(([key, cell]) => {
      const [fromSeq, toSeq] = key.split('->').map(Number);
      const known = cell.state === 'KNOWN';
      return {
        fromSeq,
        toSeq,
        classCode,
        state: cell.state,
        count: known ? cell.count : null,
        observedAt: known ? (cell.observedAt ?? observedAt) : null,
        validUntil: known ? (cell.validUntil ?? validUntil) : null,
        source: cell.source ?? 'manual',
      };
    });
  }, [drafts, classCode]);

  const plan = useMemo(
    () =>
      planSplitJourney({
        train,
        fromStationId: fromStop.stationId,
        toStationId: toStop.stationId,
        boardingDateIso: boardingDate,
        classCode,
        requiredSeats: qty,
        observations,
      }),
    [train, fromStop, toStop, boardingDate, classCode, qty, observations],
  );
  const best = plan.bestCandidate;
  const need = calculateTicketNeed(best?.legs.length ?? 0, qty);
  const origin = resolveOriginDateForBoarding(train, fromStop.stationId, boardingDate);

  const tag: Record<PlannerResult['status'], [string, string]> = {
    DIRECT_AVAILABLE: ['tag g', T('সরাসরি টিকিট সম্ভব', 'Direct ticket possible')],
    SPLIT_AVAILABLE: ['tag g', T('সেরা পথ পাওয়া গেছে', 'Best split found')],
    INCOMPLETE_DATA: ['tag a', T('আরও তথ্য লাগবে', 'More data needed')],
    NO_PATH: ['tag r', T('পর্যাপ্ত সিট নেই', 'Not enough seats')],
  };

  const otherTrains = validRoute ? [] : findTrainsBetween(fromStop.stationId, toStop.stationId);

  let title: string;
  if (best?.hubStation) {
    const hub = stationName(best.hubStation.id, lang);
    title = T(`${hub} হয়ে দুই টিকিটে যেতে পারবেন`, `Go via ${hub} with two tickets`);
  } else if (best) title = T('এক টিকিটেই যেতে পারবেন', 'One ticket covers the whole way');
  else if (!validRoute) title = T('এই দিকে ট্রেনটি চলে না', 'The train does not run in this direction');
  else if (plan.status === 'NO_PATH') title = T(`এই ট্রেনে ${qty} সিটের পথ নেই`, `No route with ${qty} seats on this train`);
  else title = T('নিচের টেবিলে সিট সংখ্যা দিন', 'Enter seat counts in the table below');

  const legFares = best?.legs.map((l) => quoteFare(train, l.fromStation.id, l.toStation.id, classCode)) ?? [];
  const totalFare = formatFare({
    amount: legFares.reduce((sum, f) => sum + (f?.amount ?? 0), 0),
    official: legFares.every((f) => f?.official),
  });

  const rows = validRoute
    ? [
        { hub: null, legs: [[fromStop, toStop]] },
        ...middleStops.map((hub) => ({
          hub,
          legs: [
            [fromStop, hub],
            [hub, toStop],
          ],
        })),
      ]
    : [];

  return (
    <>
      <PageHead />

      <div className="cols c2">
        <div className="col">
          <section className="card">
            <h2>{T('যাত্রা ঠিক করুন', 'Your journey')}</h2>
            <Pick
              kind="train"
              label={T('ট্রেন', 'Train')}
              placeholder={T('ট্রেন বাছুন', 'Choose a train')}
              value={train.number}
              options={trainOptions(lang, fromStop.stationId, toStop.stationId)}
              onChange={(number) => changeTrain(number)}
            />
            <div className="g2">
              <Sel wide label={T('উঠবেন', 'Board at')} value={fromStop.stationId} options={stopOptions(train, lang, [], true)} onChange={setFromId} />
              <Sel wide label={T('নামবেন', 'Get off at')} value={toStop.stationId} options={stopOptions(train, lang, [], true)} onChange={setToId} />
              <Inp
                className="wide"
                label={T('বোর্ডিং তারিখ', 'Boarding date')}
                type="date"
                required
                value={boardingDate}
                onChange={(date) => {
                  if (!date) return;
                  setBoardingDate(date);
                  clearSeats(train, date);
                }}
              />
              <Sel
                wide
                label={T('শ্রেণি', 'Class')}
                value={classCode}
                options={classOptions(lang, train.classes)}
                onChange={(c) => {
                  setWantedClass(c as SeatClassCode);
                  clearSeats(train, boardingDate, c as SeatClassCode);
                }}
              />
            </div>
            <Seg
              label={T('প্রয়োজনীয় সিট (1–4)', 'Seats needed (1–4)')}
              value={qty}
              options={[
                [1, '1'],
                [2, '2'],
                [3, '3'],
                [4, '4'],
              ]}
              onChange={setQty}
            />
            {origin.boardingDayOffset > 0 && (
              <div className="note">
                <Icon name="moon" />
                <div>
                  {T(
                    `রাতের ট্রেন: ${formatDate(boardingDate)} তারিখে উঠতে হলে মূল ট্রেন ${formatDate(origin.originDateIso)} তারিখে ছাড়ে।`,
                    `Overnight train: to board on ${formatDate(boardingDate)}, it leaves its first station on ${formatDate(origin.originDateIso)}.`,
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="card">
            <h2>{T('সিটের তথ্য আনুন', 'Bring in seat counts')}</h2>
            <p className="mu sm">
              {T(
                'হাব টেবিলের প্রতিটি অংশে পোর্টালের লিংক আছে। দেখে পাওয়া সংখ্যা সেখানে বসান। Extension থাকলে পোর্টালে Search করে "সিট-সংখ্যা RAR Rail app-এ নিন" চাপুন, সংখ্যা নিজে বসবে।',
                'Every segment in the hub table has a portal link. Enter the number you see there. With the extension, search on the portal and press its "সিট-সংখ্যা RAR Rail app-এ নিন" button to fill the numbers in.',
              )}
            </p>
            {onRoute && (
              <div className="net">
                <b className="sm">
                  {T('Extension থেকে আসা online সিট', 'Online seats from the extension')} · {formatClock(dhakaClock(onRoute.at))}
                </b>
                <div className="chips wrap">
                  {onRoute.rows.map((r) => (
                    <button
                      key={`${r.train} ${r.classCode}`}
                      type="button"
                      className={r.train === train.number && r.classCode === classCode ? 'chip on' : 'chip'}
                      aria-pressed={r.train === train.number && r.classCode === classCode}
                      onClick={() => changeTrain(r.train, r.classCode)}
                    >
                      <b>{r.count}</b> {r.train} {r.classCode}
                    </button>
                  ))}
                </div>
                <p className="mu sm">
                  {T('15 মিনিট পরে সংখ্যাগুলো আর ধরা হয় না, তখন আবার আনুন।', 'After 15 minutes these numbers are no longer used; bring them in again.')}
                </p>
              </div>
            )}
            <button type="button" className="b2" onClick={loadDemo} disabled={!middleStops.length}>
              {T('নমুনা ডেটা লোড করুন', 'Load sample data')}
            </button>
            <details className="fold">
              <summary>{T('Snapshot JSON ইমপোর্ট', 'Import snapshot JSON')}</summary>
              <div className="net">
                <p className="mu sm">
                  {T(
                    'সিট-সংখ্যার JSON এখানে পেস্ট করুন। টোকেন, cookie, OTP বা PNR থাকলে নেওয়া হয় না।',
                    'Paste seat-count JSON here. Anything with a token, cookie, OTP or PNR is refused.',
                  )}
                </p>
                <Area label="Snapshot JSON" value={snapshotJson} onChange={setSnapshotJson} />
                <div className="g2">
                  <button
                    type="button"
                    className="b2"
                    onClick={() => {
                      setSnapshotJson(makeSampleExtensionSnapshot(train.number, boardingDate));
                      setImportResult(null);
                    }}
                  >
                    {T('নমুনা JSON', 'Sample JSON')}
                  </button>
                  <button type="button" className="b1" disabled={!snapshotJson.trim()} onClick={importSnapshot}>
                    {T('ইমপোর্ট', 'Import')}
                  </button>
                </div>
                {importResult && (
                  <div className={importResult.ok ? 'note g' : 'note r'} role="status">
                    <Icon name={importResult.ok ? 'check' : 'alert'} />
                    <div>{importResult.text}</div>
                  </div>
                )}
              </div>
            </details>
          </section>
        </div>

        <div className="col">
          <section className="card" aria-live="polite">
            <div className="row">
              {validRoute ? (
                <span className={tag[plan.status][0]}>{tag[plan.status][1]}</span>
              ) : (
                <span className="tag a">{T('ট্রেন বদলাতে হবে', 'Another train needed')}</span>
              )}
            </div>
            <h2>{title}</h2>
            {sample && (
              <div className="note a">
                <Icon name="info" />
                <div className="gr">{T('এগুলো নমুনা সংখ্যা, আসল সিট নয়।', 'These are sample numbers, not real seats.')}</div>
                <button type="button" className="b3" onClick={() => clearSeats()}>
                  {T('মুছুন', 'Clear')}
                </button>
              </div>
            )}
            {validRoute ? (
              <RouteOptions train={train} rows={rows} drafts={drafts} need={qty} bestHub={best ? (best.hubStation?.id ?? 'direct') : null} />
            ) : (
              <div className="net">
                <p>
                  {otherTrains.length
                    ? T(
                        `${stationName(fromStop.stationId, 'bn')} থেকে ${stationName(toStop.stationId, 'bn')} এই ট্রেনগুলো যায়। একটি বাছুন:`,
                        `These trains go from ${stationName(fromStop.stationId, 'en')} to ${stationName(toStop.stationId, 'en')}. Choose one:`,
                      )
                    : T('এই দিকে সরাসরি কোনো আন্তঃনগর ট্রেন নেই।', 'No direct intercity train runs this way.')}
                </p>
                <div className="chips wrap">
                  {otherTrains.map((t) => (
                    <button key={t.number} type="button" className="chip" onClick={() => changeTrain(t.number)}>
                      <b>{t.number}</b> {trainName(t, lang)} · {formatClock(getLegTimes(t, fromStop.stationId, toStop.stationId)?.departure)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="b2"
                  onClick={() => {
                    setFromId(toStop.stationId);
                    setToId(fromStop.stationId);
                    clearSeats();
                  }}
                >
                  <Icon name="swap" /> {T('উঠা-নামার স্টেশন অদলবদল করুন', 'Swap the two stations')}
                </button>
              </div>
            )}
            {validRoute && (
              <p>
                {best
                  ? T(
                      `কমপক্ষে ${best.bottleneckSeats}টি সিট · ভাড়া ${totalFare}/জন।`,
                      `At least ${best.bottleneckSeats} seats · fare ${totalFare} per person.`,
                    ) +
                    (best.legs.length > 1
                      ? T(
                          ' দুই টিকিটে একই বগি বা পাশাপাশি সিট নিশ্চিত নয়, পোর্টালে বগি মিলিয়ে কিনুন।',
                          ' Two tickets do not guarantee the same coach, so match coaches on the portal.',
                        )
                      : '')
                  : T(
                      'পোর্টালে দেখে পাওয়া সংখ্যা বসান। তথ্য অজানা বা পুরোনো হলে app ধরে নেয় না যে সিট নেই।',
                      'Enter the counts you see on the portal. Unknown or old data is never treated as “no seats”.',
                    )}
              </p>
            )}
            {need.exceedsSingleId && (
              <div className="note a">
                <Icon name="alert" />
                <div>
                  {T(
                    `মোট ${need.totalTickets}টি টিকিট লাগবে (${qty} জন × ${best?.legs.length} অংশ)। এক ID-তে সর্বোচ্চ ${MAX_TICKETS_PER_ID}টি, তাই ${need.idsNeeded}টি আলাদা ID প্রস্তুত রাখুন।`,
                    `You need ${need.totalTickets} tickets (${qty} people × ${best?.legs.length} parts). One ID can buy ${MAX_TICKETS_PER_ID}, so keep ${need.idsNeeded} IDs ready.`,
                  )}
                </div>
              </div>
            )}
            {best && (
              <div className="net">
                {best.legs.map((leg, i) => (
                  <div key={leg.toStation.id} className="tk">
                    <div>
                      <b>
                        {i + 1}. {stationName(leg.fromStation.id, lang)} → {stationName(leg.toStation.id, lang)}
                      </b>
                      <div className="mu sm">
                        {formatClock(leg.fromStop.departure ?? leg.fromStop.arrival)} – {formatClock(leg.toStop.arrival ?? leg.toStop.departure)} ·{' '}
                        {formatFare(legFares[i])} · {T(`খালি ${leg.availableCount} · কিনবেন ${qty}`, `${leg.availableCount} free · buy ${qty}`)}
                      </div>
                    </div>
                    <a className="b1" href={leg.portalUrl} target="_blank" rel="noopener noreferrer">
                      <Icon name="external" /> {T(`টিকিট ${i + 1} খুলুন`, `Open ticket ${i + 1}`)}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>

          {validRoute && (
            <section className="card">
              <div className="ph">
                <h2>{T('হাব যাচাই টেবিল', 'Hub table')}</h2>
                <p className="mu sm">
                  {trainLabel(train.number, lang)} · {classCode} · {formatDate(boardingDate)} ·{' '}
                  {T(`${1 + middleStops.length * 2}টি অংশ, প্রধান হাব সবার ওপরে`, `${1 + middleStops.length * 2} segments, main hubs first`)}
                </p>
              </div>
              {rows.map(({ hub, legs }) => {
                const isBest = best ? (best.hubStation?.id ?? null) === (hub?.stationId ?? null) : false;
                return (
                  <div key={hub?.stationId ?? 'direct'} className={isBest ? 'hub best' : 'hub'}>
                    <div className="row sb">
                      <h3>
                        {hub
                          ? T(`${stationName(hub.stationId, 'bn')} হয়ে`, `Via ${stationName(hub.stationId, 'en')}`)
                          : T('সরাসরি', 'Direct')}
                      </h3>
                      {hub && train.priorityHubIds.includes(hub.stationId) && (
                        <span className="tag a">{T('প্রধান হাব', 'Main hub')}</span>
                      )}
                    </div>
                    <div className="legs">
                      {legs.map(([from, to]) => {
                        const key = pairKey(from, to);
                        return (
                          <SegmentCell
                            key={key}
                            id={`seats-${key}`}
                            name={`${stationName(from.stationId, lang)} → ${stationName(to.stationId, lang)}`}
                            cell={drafts[key] ?? { state: 'UNKNOWN', count: 0 }}
                            need={qty}
                            portalUrl={buildOfficialPortalUrl(
                              STATION_BY_ID[from.stationId],
                              STATION_BY_ID[to.stationId],
                              boardingDate,
                              classCode,
                            )}
                            onChange={(patch) => updateCell(key, patch)}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

/** Every way to make the journey, drawn to the time it takes. A part fills with colour once its seats are known. */
function RouteOptions({
  train,
  rows,
  drafts,
  need,
  bestHub,
}: {
  train: TrainDefinition;
  rows: Array<{ hub: TrainStop | null; legs: TrainStop[][] }>;
  drafts: Record<string, CellDraft>;
  need: number;
  bestHub: string | null;
}) {
  const { lang, T } = useUi();
  const [start, end] = rows[0].legs[0];
  const minutes = (from: TrainStop, to: TrainStop) => getLegTimes(train, from.stationId, to.stationId)?.minutes ?? 1;

  return (
    <div className="ways">
      <div className="row sb">
        <b>
          {stationName(start.stationId, lang)} <span className="mu sm">{formatClock(start.departure ?? start.arrival)}</span>
        </b>
        <span className="mu sm">{formatDuration(minutes(start, end), T)}</span>
        <b>
          <span className="mu sm">{formatClock(end.arrival ?? end.departure)}</span> {stationName(end.stationId, lang)}
        </b>
      </div>
      {rows.map(({ hub, legs }) => (
        <div key={hub?.stationId ?? 'direct'} className={bestHub === (hub?.stationId ?? 'direct') ? 'way best' : 'way'}>
          <div className="sm">
            {hub ? (
              <>
                {T(`${stationName(hub.stationId, 'bn')} হয়ে`, `Via ${stationName(hub.stationId, 'en')}`)}{' '}
                <span className="mu">{formatClock(hub.arrival ?? hub.departure)}</span>
              </>
            ) : (
              T('সরাসরি, এক টিকিটে', 'Direct, one ticket')
            )}
          </div>
          <div className="way-l">
            {legs.map(([from, to]) => {
              const key = pairKey(from, to);
              const cell = drafts[key];
              const known = cell?.state === 'KNOWN';
              const look = !known ? '' : cell.count >= need ? ' ok' : cell.count > 0 ? ' few' : ' none';
              const name = `${stationName(from.stationId, lang)} → ${stationName(to.stationId, lang)}`;
              const seats = known ? T(`${cell.count} সিট`, `${cell.count} seats`) : T('সিট কত?', 'Seats?');
              return (
                <button
                  key={key}
                  type="button"
                  className={`way-s${look}`}
                  style={{ flexGrow: minutes(from, to) }}
                  aria-label={`${name}: ${seats}`}
                  onClick={() => document.getElementById(`seats-${key}`)?.focus()}
                >
                  {seats}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="mu sm">
        {T(
          'দাগের দৈর্ঘ্য মানে সময়। কোনো অংশে চাপুন, নিচের টেবিলে সিট সংখ্যা বসান। সবুজ: যথেষ্ট, হলুদ: কম, লাল: নেই।',
          'Length shows travel time. Tap a part to enter its seats below. Green: enough, yellow: too few, red: none.',
        )}
      </p>
    </div>
  );
}

function SegmentCell({
  id,
  name,
  cell,
  need,
  portalUrl,
  onChange,
}: {
  id: string;
  name: string;
  cell: CellDraft;
  need: number;
  portalUrl: string;
  onChange: (patch: Partial<CellDraft>) => void;
}) {
  const { T } = useUi();
  const known = cell.state === 'KNOWN';
  return (
    <div>
      <div className="leg">
        <span className="sm">{name}</span>
        <select
          className="in"
          aria-label={T(`${name}, তথ্যের অবস্থা`, `${name}, data state`)}
          value={cell.state}
          onChange={(e) => onChange({ state: e.target.value as ObservationState })}
        >
          <option value="UNKNOWN">{T('অজানা', 'Unknown')}</option>
          <option value="KNOWN">{T('জানা আছে', 'Known')}</option>
          <option value="STALE">{T('পুরোনো', 'Old')}</option>
          <option value="ERROR">{T('ত্রুটি', 'Error')}</option>
        </select>
        <input
          id={id}
          className="in num"
          type="number"
          inputMode="numeric"
          min={0}
          max={200}
          aria-label={T(`${name}, সিট সংখ্যা`, `${name}, seat count`)}
          placeholder="–"
          value={known ? cell.count : ''}
          onChange={(e) =>
            onChange(
              e.target.value === ''
                ? { state: 'UNKNOWN', count: 0 }
                : {
                    state: 'KNOWN',
                    count: Math.max(0, Math.floor(Number(e.target.value))),
                    observedAt: null,
                    validUntil: null,
                    source: 'manual',
                  },
            )
          }
        />
        <a className="ib" href={portalUrl} target="_blank" rel="noopener noreferrer" aria-label={T(`${name}, পোর্টালে দেখুন`, `${name}, check on the portal`)}>
          <Icon name="external" />
        </a>
      </div>
      <div className="bar">
        <i className={known && cell.count < need ? 'lo' : ''} style={{ width: known ? `${Math.min(100, (cell.count / need) * 100)}%` : 0 }} />
      </div>
    </div>
  );
}
