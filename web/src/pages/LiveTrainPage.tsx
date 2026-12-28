import { useEffect, useMemo, useState } from 'react';
import { TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { plannedPositions, plannedStops, positionAt, type LiveTrain, type PlannedPosition } from '../../../shared/live-train';
import type { FamilyCheckin } from '../../../shared/types';
import { CheckinForm, FamilyPlaces } from '../components/live/FamilyCheckins';
import { placeAt, RailMap, StationLabel } from '../components/live/RailMap';
import { StationBoard } from '../components/live/StationBoard';
import { TrainView, type TrainTab } from '../components/live/TrainView';
import { Seg } from '../components/fields';
import { Icon } from '../components/Icon';
import { Pick } from '../components/Pick';
import { api } from '../lib/api';
import { clockAt, delayText, stationName, timeAgo, trainName, trainOptions } from '../lib/format';
import { useNow, usePolled } from '../lib/live-data';
import { saveLastTrain } from '../lib/storage';
import { useUi, type Jump } from '../lib/ui';

type View = 'list' | 'map' | 'station';

const REFRESH_MS = 30_000;
const PLANNED_SHOWN = 7;
const CITIES = ['dhaka', 'chattogram', 'khulna', 'sylhet', 'rangpur', 'mymensingh', 'rajshahi', 'coxs_bazar'];

/** The two stops a train is between, or the last one. */
function around(trainNumber: string, km: number) {
  const plan = plannedStops(TRAIN_BY_NUMBER[trainNumber]);
  const i = plan.findIndex((s) => s.km > km);
  return { plan, next: i < 0 ? plan[plan.length - 1] : plan[i], before: plan[Math.max(0, (i < 0 ? plan.length : i) - 1)] };
}

export function LiveTrainPage({ jump }: { jump: Jump }) {
  const { T, lang, online, trip } = useUi();
  const [open, setOpen] = useState<{ train: string; tab: TrainTab; coach: string } | null>(() =>
    jump.train && TRAIN_BY_NUMBER[jump.train] ? { train: jump.train, tab: jump.coach === undefined ? 'stops' : 'coach', coach: jump.coach ?? '' } : null,
  );
  const [view, setView] = useState<View>('list');
  const [fresh, setFresh] = useState(30);
  const [allPlanned, setAllPlanned] = useState(false);
  const [picked, setPicked] = useState('');
  const [checkins, setCheckins] = useState<FamilyCheckin[]>([]);
  const now = useNow();
  const { data } = usePolled(online && !open ? () => api.getLiveTrains() : null, 'live', REFRESH_MS);

  const lives = useMemo(() => (data?.trains ?? []).filter((t) => TRAIN_BY_NUMBER[t.trainNumber]), [data]);
  const shown = lives.filter((t) => now - Date.parse(t.seenAt) <= fresh * 60_000);
  const planned = useMemo(() => {
    const seen = new Set(shown.map((t) => t.trainNumber));
    return plannedPositions(now).filter((p) => !seen.has(p.train.number));
  }, [now, shown]);

  useEffect(() => {
    if (!online) return;
    api
      .getCheckins()
      .then((res) => setCheckins(res.checkins))
      .catch(() => {});
  }, [online]);

  function openTrain(train: string, tab: TrainTab = 'stops') {
    saveLastTrain(train);
    setOpen({ train, tab, coach: '' });
    window.scrollTo(0, 0);
  }

  if (open) {
    return (
      <TrainView
        key={open.train}
        train={TRAIN_BY_NUMBER[open.train]}
        firstTab={open.tab}
        firstCoach={open.coach}
        onBack={() => {
          setOpen(null);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  return (
    <>
      <div className="row sb">
        <h1>{T('লাইভ ট্রেন', 'Live trains')}</h1>
        <span className={shown.length ? 'tag g' : 'tag'}>
          {shown.length > 0 && <span className="dot" />}
          {T(`${shown.length}টি live`, `${shown.length} live`)}
        </span>
      </div>
      <div className="lv-seg">
        <Seg
          bare
          label={T('কী দেখবেন', 'What to show')}
          value={view}
          options={[
            ['list', T('তালিকা', 'List')],
            ['map', T('ম্যাপ', 'Map')],
            ['station', T('স্টেশন', 'Station')],
          ]}
          onChange={setView}
        />
      </div>

      <div className="cols duo even">
        {view === 'station' ? (
          <StationBoard lives={lives} nowMs={now} onOpen={openTrain} />
        ) : (
          <section className={view === 'list' ? 'card' : 'card beside'}>
            <Pick
              kind="train"
              bare
              label={T('ট্রেন খুঁজুন', 'Find a train')}
              placeholder={T('ট্রেনের নাম, নম্বর বা স্টেশন', 'Train name, number or station')}
              value=""
              options={trainOptions(lang, trip.from, trip.to)}
              onChange={openTrain}
            />
            <h2>{T('সদস্যের location থেকে', 'From members’ locations')}</h2>
            <div className="chips" role="group" aria-label={T('শেষ খবর কত পুরোনো', 'How old the news may be')}>
              {(
                [
                  [10, T('10 মিনিট', '10 min')],
                  [30, T('30 মিনিট', '30 min')],
                  [60, T('1 ঘণ্টা', '1 hour')],
                  [120, T('2 ঘণ্টা', '2 hours')],
                ] as const
              ).map(([value, text]) => (
                <button key={value} type="button" className={value === fresh ? 'chip on' : 'chip'} aria-pressed={value === fresh} onClick={() => setFresh(value)}>
                  {text}
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <p className="mu">
                {online
                  ? T(
                      'এই সময়ের মধ্যে কেউ location পাঠায়নি। ট্রেনে থাকলে ট্রেনটি খুলে “আমি এই ট্রেনে আছি” চালু করুন।',
                      'Nobody has shared a location in this time. If you are on a train, open it and switch on “I am on this train”.',
                    )
                  : T(
                      'Live দেখতে ইন্টারনেট আর login লাগবে। নিচের হিসাব offline-এও চলে।',
                      'Live trains need the internet and a signed-in account. The estimates below work offline.',
                    )}
              </p>
            ) : (
              <div>
                {shown.map((t) => (
                  <LiveRow key={t.trainNumber} live={t} onOpen={openTrain} />
                ))}
              </div>
            )}
            <div>
              <div className="row sb">
                <h2>{T('সময়সূচি অনুযায়ী এখন পথে', 'On the way by the timetable')}</h2>
                <span className="tag">{T(`${planned.length}টি`, String(planned.length))}</span>
              </div>
              <p className="mu sm">{T('এগুলো হিসাব, live নয়। দেরি থাকলে ট্রেন আরও পেছনে থাকবে।', 'These are worked out, not live. A late train is further back.')}</p>
            </div>
            <div>
              {(allPlanned ? planned : planned.slice(0, PLANNED_SHOWN)).map((p) => (
                <PlannedRow key={p.train.number} planned={p} onOpen={openTrain} />
              ))}
            </div>
            {planned.length > PLANNED_SHOWN && (
              <button type="button" className="b2" onClick={() => setAllPlanned(!allPlanned)}>
                {allPlanned ? T('কম দেখান', 'Show fewer') : T('সব দেখুন', 'Show all')}
              </button>
            )}
          </section>
        )}
        <div className="stack">
          <section className={view === 'map' ? 'card grow' : 'card grow beside'}>
            <CountryMap lives={shown} planned={planned} picked={picked} onPick={setPicked} />
            <div className="key">
              <span>
                <i className="l" />
                {T('সদস্যের location', 'Member’s location')}
              </span>
              <span>
                <i />
                {T('সময়সূচির হিসাব', 'By the timetable')}
              </span>
            </div>
            <PickedRow lives={shown} planned={planned} picked={picked} onOpen={openTrain} />
          </section>
          <FamilyPlaces checkins={checkins} />
        </div>
      </div>
      <CheckinForm onSent={(checkin) => setCheckins((all) => [checkin, ...all])} />
    </>
  );
}

function LiveRow({ live, onOpen }: { live: LiveTrain; onOpen: (train: string, tab?: TrainTab) => void }) {
  const { lang, T } = useUi();
  const train = TRAIN_BY_NUMBER[live.trainNumber];
  const { plan, next } = around(live.trainNumber, live.km);
  const [first, last] = [plan[0], plan[plan.length - 1]];
  const percent = Math.round((live.km / last.km) * 100);
  return (
    <div className="lt">
      <div className="row">
        <button type="button" className="nm gr" onClick={() => onOpen(train.number)}>
          <b>
            {train.number} · {trainName(train, lang)}
          </b>
          <span className="mu sm">
            {stationName(first.stationId, lang)} → {stationName(last.stationId, lang)}
          </span>
        </button>
        <span className="tag g">
          <span className="dot" />
          {timeAgo(live.seenAt, T)}
        </span>
        <button type="button" className="ib" onClick={() => onOpen(train.number, 'chat')} aria-label={T('এই ট্রেনের চ্যাট', 'Chat of this train')}>
          <Icon name="message" />
        </button>
      </div>
      <div className="pg">
        <i style={{ width: `${percent}%` }} />
        <b style={{ left: `${Math.min(94, Math.max(6, percent))}%` }}>{percent}%</b>
      </div>
      <div className="row sb sm">
        <span className="mu num">{clockAt(first.departs ?? 0)}</span>
        <span>
          <b>{stationName(next.stationId, lang)}</b> {clockAt((next.arrives ?? next.departs!) + Math.max(0, live.delay))}
        </span>
        <span className="mu num">{clockAt(last.arrives ?? 0)}</span>
      </div>
      <div>
        <span className={live.delay >= 5 ? 'tag a' : 'tag g'}>{delayText(live.delay, T)}</span>
      </div>
    </div>
  );
}

function PlannedRow({ planned, onOpen }: { planned: PlannedPosition; onOpen: (train: string) => void }) {
  const { lang, T } = useUi();
  const { train, km } = planned;
  const { plan, next, before } = around(train.number, km);
  return (
    <button type="button" className="er" onClick={() => onOpen(train.number)}>
      <span className="no">{train.number}</span>
      <span className="gr">
        <b>{trainName(train, lang)}</b>
        <span className="mu sm">
          {T(
            `${stationName(before.stationId, lang)} আর ${stationName(next.stationId, lang)} স্টেশনের মাঝে`,
            `Between ${stationName(before.stationId, lang)} and ${stationName(next.stationId, lang)}`,
          )}
        </span>
      </span>
      <span className="mu sm num">{Math.round((km / plan[plan.length - 1].km) * 100)}%</span>
    </button>
  );
}

function CountryMap({ lives, planned, picked, onPick }: { lives: LiveTrain[]; planned: PlannedPosition[]; picked: string; onPick: (train: string) => void }) {
  const { lang, T } = useUi();
  const chosen = lives.find((t) => t.trainNumber === picked) ?? lives[0] ?? null;
  return (
    <RailMap height={520} focus={chosen}>
      {({ zoom }) => (
        <>
          {CITIES.map((id) => (
            <StationLabel key={id} id={id} className={id === 'coxs_bazar' ? 'lf' : ''} />
          ))}
          {planned.map(({ train, km }) => {
            const at = positionAt(train, km);
            return (
              at && (
                <button
                  key={train.number}
                  type="button"
                  className={train.number === picked ? 'mk on' : 'mk'}
                  style={placeAt(at)}
                  onClick={() => onPick(train.number)}
                  aria-label={T(`${train.number} ${trainName(train, lang)}, সময়সূচির হিসাব`, `${train.number} ${trainName(train, lang)}, by the timetable`)}
                >
                  <i />
                  {(zoom > 1.5 || train.number === picked) && <em>{train.number}</em>}
                </button>
              )
            );
          })}
          {lives.map((t) => (
            <button
              key={t.trainNumber}
              type="button"
              className="mk lv"
              style={placeAt(t)}
              onClick={() => onPick(t.trainNumber)}
              aria-label={`${t.trainNumber} ${trainName(TRAIN_BY_NUMBER[t.trainNumber], lang)}, live`}
            >
              <Icon name="train" size={16} />
              {t.trainNumber}
            </button>
          ))}
        </>
      )}
    </RailMap>
  );
}

function PickedRow({ lives, planned, picked, onOpen }: { lives: LiveTrain[]; planned: PlannedPosition[]; picked: string; onOpen: (train: string) => void }) {
  const { T } = useUi();
  const live = lives.find((t) => t.trainNumber === picked);
  const byPlan = planned.find((p) => p.train.number === picked);
  if (live) return <LiveRow live={live} onOpen={onOpen} />;
  if (byPlan) return <PlannedRow planned={byPlan} onOpen={onOpen} />;
  return <p className="mu sm">{T('ম্যাপে একটি ট্রেনে চাপ দিন।', 'Tap a train on the map.')}</p>;
}
