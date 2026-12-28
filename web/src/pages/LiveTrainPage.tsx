import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { TRAIN_BY_NUMBER, TRAINS } from '../../../shared/br-data';
import { plannedPositions, positionAt, type LiveTrain, type PlannedPosition } from '../../../shared/live-train';
import type { FamilyCheckin } from '../../../shared/types';
import { CheckinForm, FamilyPlaces } from '../components/live/FamilyCheckins';
import { placeAt, RailMap, StationLabel } from '../components/live/RailMap';
import { StationBoard } from '../components/live/StationBoard';
import { TimeStrip } from '../components/live/TimeStrip';
import { trainNow, TrainProgress, TrainRow, type TrainNow } from '../components/live/TrainFocus';
import { TrainView, type TrainScreen, type TrainTab } from '../components/live/TrainView';
import { Seg } from '../components/fields';
import { Icon } from '../components/Icon';
import { Pick, Star } from '../components/Pick';
import { api } from '../lib/api';
import { clockAt, trainName, trainOptions } from '../lib/format';
import { useNow, usePolled, useWide } from '../lib/live-data';
import { useMapClock } from '../lib/map-clock';
import { saveLastTrain } from '../lib/storage';
import { useFavourites } from '../lib/trains';
import { useUi, type Jump } from '../lib/ui';

const LiveMap = lazy(() => import('../components/live/LiveMap'));

type View = 'map' | 'list' | 'station';

const REFRESH_MS = 30_000;
const CITIES = ['dhaka', 'chattogram', 'khulna', 'sylhet', 'rangpur', 'mymensingh', 'rajshahi', 'coxs_bazar'];

interface Running {
  number: string;
  state: TrainNow;
}

export function LiveTrainPage({ jump }: { jump: Jump }) {
  const { T, lang, online, trip } = useUi();
  const [open, setOpen] = useState<{ train: string; tab: TrainTab; coach: string; screen: TrainScreen } | null>(() =>
    jump.train && TRAIN_BY_NUMBER[jump.train]
      ? { train: jump.train, tab: jump.coach === undefined ? 'stops' : 'coach', coach: jump.coach ?? '', screen: 'train' }
      : null,
  );
  const [view, setView] = useState<View>(jump.spot ? 'station' : 'map');
  const [fresh, setFresh] = useState(30);
  const [chosen, setChosen] = useState('');
  const [follow, setFollow] = useState(false);
  const [station, setStation] = useState(trip.from);
  const [noMap, setNoMap] = useState(false);
  const [checkins, setCheckins] = useState<FamilyCheckin[]>([]);
  const favourites = useFavourites();
  const wide = useWide();
  const now = useNow();
  const clock = useMapClock();
  const present = clock.mode === 'now' || clock.mode === 'intro';
  const at = clock.mode === 'intro' ? Date.now() : clock.shown;
  const { data } = usePolled(online && !open ? () => api.getLiveTrains() : null, 'live', REFRESH_MS);

  const lives = useMemo(() => (data?.trains ?? []).filter((t) => TRAIN_BY_NUMBER[t.trainNumber]), [data]);
  const shown = useMemo(() => lives.filter((t) => now - Date.parse(t.seenAt) <= fresh * 60_000), [lives, now, fresh]);

  // Members' trains first, then by who reaches a station soonest
  const running = useMemo((): Running[] => {
    const byLive = new Map(present ? shown.map((t) => [t.trainNumber, t]) : []);
    return TRAINS.flatMap((train) => {
      const state = trainNow(train, byLive.get(train.number) ?? null, at);
      return state ? [{ number: train.number, state }] : [];
    }).sort((a, b) => Number(b.state.live !== null) - Number(a.state.live !== null) || (a.state.leavesAtMs ?? a.state.nextAtMs) - (b.state.leavesAtMs ?? b.state.nextAtMs));
  }, [shown, present, at]);
  const planned = useMemo(() => (noMap ? plannedPositions(at).filter((p) => !shown.some((t) => t.trainNumber === p.train.number)) : []), [noMap, at, shown]);
  const standing = running.filter((r) => r.state.standingId).length;

  // Until one is chosen: a member's train, a favourite, one of the chosen journey, or whichever comes in next.
  // It stays the same while the page is open.
  const [first] = useState(() => {
    const isOnWay = (number: string) => TRAIN_BY_NUMBER[number] && trainNow(TRAIN_BY_NUMBER[number], null, Date.now()) !== null;
    const ofTrip = TRAINS.filter((t) => {
      const [from, to] = [trip.from, trip.to].map((id) => t.stops.findIndex((s) => s.stationId === id));
      return from >= 0 && to > from;
    }).map((t) => t.number);
    return [...favourites, ...ofTrip, ...TRAINS.map((t) => t.number)].find(isOnWay) ?? TRAINS[0].number;
  });
  const picked = chosen || shown[0]?.trainNumber || first;
  const pickedTrain = TRAIN_BY_NUMBER[picked];
  const pickedState = running.find((r) => r.number === picked)?.state ?? null;

  useEffect(() => {
    if (!online) return;
    api
      .getCheckins()
      .then((res) => setCheckins(res.checkins))
      .catch(() => {});
  }, [online]);

  function openTrain(train: string, tab: TrainTab = 'stops', screen: TrainScreen = 'train') {
    saveLastTrain(train);
    setOpen({ train, tab, coach: '', screen });
    window.scrollTo(0, 0);
  }
  function pick(train: string) {
    setChosen(train);
    setFollow(true);
    setView('map');
  }
  function showStation(id: string) {
    setStation(id);
    if (!wide) setView('station');
    window.setTimeout(() => document.getElementById('board')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
  }

  if (open) {
    return (
      <TrainView
        key={open.train}
        train={TRAIN_BY_NUMBER[open.train]}
        firstTab={open.tab}
        firstCoach={open.coach}
        firstScreen={open.screen}
        onBack={() => {
          setOpen(null);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  const time = clockAt(Math.floor(at / 60_000) + 360);
  const oldMap = <CountryMap lives={present ? shown : []} planned={planned} picked={picked} onPick={setChosen} />;
  return (
    <>
      <div className="row sb">
        <h1>{T('লাইভ ট্রেন', 'Live trains')}</h1>
        <span className="mu sm num">
          {T(`পথে ${running.length}টি, স্টেশনে দাঁড়িয়ে ${standing}টি`, `${running.length} on the way, ${standing} at a station`)}
          {shown.length > 0 && (
            <span className="tag g lvc">
              <span className="dot" />
              {T(`${shown.length}টি live`, `${shown.length} live`)}
            </span>
          )}
        </span>
      </div>
      {!wide && (
        <Seg
          bare
          label={T('কী দেখবেন', 'What to show')}
          value={view}
          options={[
            ['map', T('ম্যাপ', 'Map')],
            ['list', T('তালিকা', 'List')],
            ['station', T('স্টেশন', 'Station')],
          ]}
          onChange={setView}
        />
      )}

      <div className="lvp">
        <section className={view === 'map' ? 'card lvm' : 'card lvm beside'}>
          {noMap ? (
            oldMap
          ) : (
            <div className="lmh">
              {(wide || view === 'map') && (
                <Suspense fallback={null}>
                  <LiveMap
                    lives={shown}
                    read={clock.read}
                    present={present}
                    picked={picked}
                    onPick={pick}
                    follow={follow}
                    onFollow={setFollow}
                    onStation={showStation}
                    onFail={() => setNoMap(true)}
                  />
                </Suspense>
              )}
            </div>
          )}
          <TimeStrip clock={clock} />
          <div className="key">
            <span>
              <i />
              {T('সময়সূচির হিসাব', 'By the timetable')}
            </span>
            <span>
              <i className="l" />
              {T('সদস্যের location', 'Member’s location')}
            </span>
          </div>
        </section>

        <div className="lvs">
          <section className={view === 'map' ? 'hero' : 'hero beside'}>
            <div className="thead">
              <div className="gr">
                <h2>
                  {picked} · {trainName(pickedTrain, lang)}
                </h2>
              </div>
              <Star number={picked} />
              <button type="button" className="ib" onClick={() => openTrain(picked, 'chat')} aria-label={T('এই ট্রেনের চ্যাট', 'Chat of this train')}>
                <Icon name="message" />
              </button>
            </div>
            {pickedState ? (
              <TrainProgress train={pickedTrain} state={pickedState} at={at} />
            ) : (
              <p className="mu">
                {T(
                  `${time}-এ ট্রেনটি পথে নেই। প্রথম স্টেশন ছাড়ে ${clockAt(clockMinutes(pickedTrain.stops[0].departure))}।`,
                  `Not on its way at ${time}. It leaves its first station at ${clockAt(clockMinutes(pickedTrain.stops[0].departure))}.`,
                )}
              </p>
            )}
            <div className="g2">
              <button type="button" className="b1 hb" disabled={!pickedState || noMap} onClick={() => openTrain(picked, 'map', '3d')}>
                <Icon name="play" size={17} /> {T('3D-তে দেখুন', '3D view')}
              </button>
              <button type="button" className="b1 hb" onClick={() => openTrain(picked)}>
                <Icon name="board" size={17} /> {T('সব স্টেশন', 'All stops')}
              </button>
            </div>
          </section>

          <section className={view === 'list' ? 'card lvl' : 'card lvl beside'}>
            <Pick
              kind="train"
              bare
              label={T('ট্রেন খুঁজুন', 'Find a train')}
              placeholder={T('ট্রেনের নাম, নম্বর বা স্টেশন', 'Train name, number or station')}
              value=""
              options={trainOptions(lang, trip.from, trip.to)}
              onChange={openTrain}
            />
            <h2>{present ? T('এখন পথে', 'On the way now') : T(`${time}-এ পথে`, `On the way at ${time}`)}</h2>
            {lives.length > 0 && present && (
              <div className="chips" role="group" aria-label={T('Live খবর কত পুরোনো', 'How old live news may be')}>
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
            )}
            <div className="lvr">
              {running.map(({ number, state }) => (
                <TrainRow
                  key={number}
                  train={TRAIN_BY_NUMBER[number]}
                  name={trainName(TRAIN_BY_NUMBER[number], lang)}
                  state={state}
                  at={at}
                  picked={number === picked}
                  onPick={() => pick(number)}
                />
              ))}
              {running.length === 0 && <p className="mu">{T('এই সময়ে কোনো ট্রেন পথে নেই।', 'No train is on its way at this time.')}</p>}
            </div>
            {shown.length === 0 && present && (
              <p className="mu sm">
                {online
                  ? T('ট্রেনে থাকলে “সব স্টেশন” থেকে “আমি এই ট্রেনে আছি” চালু করুন, সবাই আসল location দেখবে।', 'On a train? Switch on “I am on this train” under All stops, and everyone sees where it really is.')
                  : T('আসল location দেখতে ইন্টারনেট আর login লাগবে।', 'Real locations need the internet and a signed-in account.')}
              </p>
            )}
          </section>
        </div>
      </div>

      <div className="cols duo even">
        <div id="board" className={view === 'station' ? 'stack' : 'stack beside'}>
          <StationBoard key={station} first={station} lives={lives} nowMs={now} onOpen={openTrain} />
        </div>
        <div className="stack">
          <div id="live-family" className="stack">
            <FamilyPlaces checkins={checkins} />
            <CheckinForm onSent={(checkin) => setCheckins((all) => [checkin, ...all])} />
          </div>
        </div>
      </div>
    </>
  );
}

const clockMinutes = (clock: string | null): number => {
  const [h, m] = (clock ?? '0:0').split(':').map(Number);
  return h * 60 + m;
};

/** The railway drawn by the app itself, for when the real map cannot be loaded. */
function CountryMap({ lives, planned, picked, onPick }: { lives: LiveTrain[]; planned: PlannedPosition[]; picked: string; onPick: (train: string) => void }) {
  const { lang, T } = useUi();
  const chosen = lives.find((t) => t.trainNumber === picked) ?? lives[0] ?? null;
  return (
    <RailMap height={420} focus={chosen}>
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
