import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { plannedPosition, plannedStops, positionAt, runMinutes } from '../../../../shared/live-train';
import { distanceKm, trainPath, type GeoPoint } from '../../../../shared/rail-map';
import type { TrainDefinition } from '../../../../shared/types';
import { api } from '../../lib/api';
import { clockAt, delayText, errorText, formatDate, stationName, timeAgo, trainName, weekday } from '../../lib/format';
import { useNow, usePolled, useWide } from '../../lib/live-data';
import { project } from '../../lib/map-base';
import { useUi } from '../../lib/ui';
import { Seg } from '../fields';
import { Icon } from '../Icon';
import { Star } from '../Pick';
import { CoachGuide } from './CoachGuide';
import { DayReportView } from './DayReportView';
import { placeAt, RailMap, StationLabel } from './RailMap';
import { TrainChat } from './TrainChat';
import { TrainStops } from './TrainStops';

const Train3d = lazy(() => import('./Train3d'));

export type TrainTab = 'stops' | 'map' | 'chat' | 'coach';
type Screen = 'train' | 'day' | '3d';

const REFRESH_MS = 30_000;
/** With this many stops or fewer the coaches go under the stations, so both columns end together. */
const SHORT_PLAN = 14;

export function TrainView({
  train,
  firstTab = 'stops',
  firstCoach = '',
  onBack,
}: {
  train: TrainDefinition;
  firstTab?: TrainTab;
  firstCoach?: string;
  onBack: () => void;
}) {
  const { lang, T, online, say, share } = useUi();
  const [tab, setTab] = useState<TrainTab>(firstTab);
  const [screen, setScreen] = useState<Screen>('train');
  const [coach, setCoach] = useState(firstCoach);
  const now = useNow();
  const { data, reload, set } = usePolled(online ? () => api.getLiveTrain(train.number) : null, train.number, REFRESH_MS);

  const plan = plannedStops(train);
  const lastKm = plan[plan.length - 1].km;
  const live = data?.live ?? null;
  const planned = plannedPosition(train, now);
  const runDate = live?.runDate ?? planned?.runDate ?? null;
  const km = live?.km ?? planned?.km ?? null;
  const at: GeoPoint | null = km === null ? null : positionAt(train, km);
  const minutes = runDate ? runMinutes(runDate, now) : 0;
  const nextIndex = km === null ? -1 : plan.findIndex((s) => s.km > km);
  const next = nextIndex < 0 ? null : plan[nextIndex];
  const before = nextIndex > 0 ? plan[nextIndex - 1] : null;
  const due = next ? (next.arrives ?? next.departs!) + Math.max(0, live?.delay ?? 0) : 0;
  const share100 = km === null ? 0 : Math.round((km / lastKm) * 100);
  const sharing = share.train === train.number;
  const path = trainPath(train);
  // A wide screen has room for everything at once; a phone shows one part at a time
  const wide = useWide();
  const shows = (part: TrainTab) => wide || tab === part;
  const short = plan.length <= SHORT_PLAN;
  const chatRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (wide && firstTab === 'chat') chatRef.current?.scrollIntoView({ block: 'center' });
  }, [wide, firstTab]);
  const coachGuide = <CoachGuide train={train} coachCode={coach} onChange={setCoach} />;

  async function follow() {
    if (!online || !data) {
      say(T('Follow করতে ইন্টারনেট আর login লাগবে।', 'Following needs the internet and a signed-in account.'));
      return;
    }
    try {
      const { following } = await api.followTrain(train.number, !data.following);
      set({ ...data, following, followers: data.followers + (following ? 1 : -1) });
      say(
        following
          ? T(
              'ট্রেনটি live হলে বা কেউ খবর দিলে notification পাবেন। Settings-এ phone বা Telegram চালু থাকতে হবে।',
              'You will be told when this train is live or someone reports. Turn on phone or Telegram alerts in Settings.',
            )
          : T('এই ট্রেনের খবর আর আসবে না।', 'You will no longer get news of this train.'),
      );
    } catch (err) {
      say(errorText(err, T));
    }
  }

  function toggleShare(on: boolean) {
    if (!on) {
      share.stop();
      reload();
    } else if (!online) {
      say(T('অবস্থান জানাতে ইন্টারনেট আর লগইন লাগবে।', 'Sharing your position needs the internet and a signed-in account.'));
    } else {
      share.start(train.number);
      // The first position takes a moment to be found and sent
      window.setTimeout(reload, 6000);
    }
  }

  const route = `${stationName(plan[0].stationId, lang)} → ${stationName(plan[plan.length - 1].stationId, lang)}`;
  const offDay = train.offDay === null ? T('প্রতিদিন চলে', 'Runs daily') : T(`${weekday(train.offDay, lang)}বার বন্ধ`, `Off on ${weekday(train.offDay, lang)}`);

  if (screen === 'day') {
    return (
      <>
        <Head title={T('দিনের report', 'Day report')} sub={`${train.number} · ${trainName(train, lang)}`} onBack={() => setScreen('train')} />
        <DayReportView train={train} />
      </>
    );
  }

  if (screen === '3d' && live) {
    const ahead = path.find((p) => p.km > live.km + 0.5) ?? path[path.length - 1];
    const from = distanceKm(ahead, live) > 0.05 ? live : path[path.length - 2];
    return (
      <>
        <Head title={`${train.number} · ${trainName(train, lang)}`} sub={`3D view · ${route}`} onBack={() => setScreen('train')} />
        <Suspense fallback={<p className="card mu">{T('3D ম্যাপ লোড হচ্ছে', 'Loading the 3D map')}</p>}>
          <Train3d
            at={{ lat: live.lat, lon: live.lon }}
            forward={Math.atan2((ahead.lon - from.lon) * Math.cos((from.lat * Math.PI) / 180), ahead.lat - from.lat)}
            number={train.number}
            name={trainName(train, lang)}
            coaches={train.coaches}
          />
        </Suspense>
        <section className="card">
          {next && (
            <div className="row sb">
              <span>
                <span className="mu">{T('পরের স্টেশন', 'Next stop')}</span> <b>{stationName(next.stationId, lang)}</b>
              </span>
              <b className="num">{clockAt(due)}</b>
            </div>
          )}
          <div className="row sb">
            <span className={live.delay >= 5 ? 'tag a' : 'tag g'}>{delayText(live.delay, T)}</span>
            <span className="mu sm">{timeAgo(live.seenAt, T)}</span>
            {live.speed !== null && <b className="num">{T(`${Math.round(live.speed)} কিমি/ঘণ্টা`, `${Math.round(live.speed)} km/h`)}</b>}
          </div>
          <p className="mu sm">
            {T(
              'ট্রেনের জায়গা, রেললাইন, রাস্তা আর নদী আসল। ট্রেনের চেহারা, মাঠ আর গাছ আঁকা।',
              'The position, track, roads and water are real. The look of the train, the fields and the trees are drawn.',
            )}
          </p>
        </section>
      </>
    );
  }

  return (
    <>
      <Head
        title={`${train.number} · ${trainName(train, lang)}`}
        sub={`${route} · ${offDay}`}
        onBack={onBack}
        actions={
          <>
            <Star number={train.number} />
            <button
              type="button"
              className="ib"
              aria-pressed={data?.following ?? false}
              onClick={() => void follow()}
              aria-label={T('এই ট্রেনের খবর পেতে থাকুন', 'Follow this train')}
            >
              <Icon name={data?.following ? 'check' : 'bell'} />
            </button>
          </>
        }
      >
        {live ? (
          <div className="toph">
            <div className="net">
              <div className="row sb">
                <span className={live.delay >= 5 ? 'big' : 'big ok'}>{delayText(live.delay, T)}</span>
                <span className="pin">
                  <span className="pulse" />
                  {timeAgo(live.seenAt, T)}
                </span>
              </div>
              {next && (
                <div className="row sb">
                  <span>
                    <span className="mu">{T('পরের স্টেশন', 'Next stop')}</span> <b>{stationName(next.stationId, lang)}</b>
                  </span>
                  <b className="num">{clockAt(due)}</b>
                </div>
              )}
              <div className="trk" aria-hidden="true">
                <i style={{ width: `${share100}%` }} />
                <em style={{ left: `${share100}%` }}>
                  <Icon name="train" size={18} />
                </em>
              </div>
            </div>
            <div className="st3">
              <div>
                <b className="num">{live.speed === null ? '–' : Math.round(live.speed)}</b>
                <span>{T('কিমি/ঘণ্টা', 'km/h')}</span>
              </div>
              <div>
                <b className="num">{Math.max(0, Math.round(lastKm - live.km))}</b>
                <span>{T('কিমি বাকি', 'km to go')}</span>
              </div>
              <div>
                <b className="num">{share100}%</b>
                <span>{T('পথ শেষ', 'of the way')}</span>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <b>{planned ? T('এখন live তথ্য নেই', 'No live position now') : T('ট্রেনটি এখন পথে থাকার কথা নয়', 'This train should not be running now')}</b>
            <div className="mu sm">
              {planned && next && before
                ? T(
                    `কোনো সদস্য এই ট্রেন থেকে location পাঠাচ্ছেন না। সময়মতো চললে এখন ${stationName(before.stationId, lang)} আর ${stationName(next.stationId, lang)} স্টেশনের মাঝে থাকার কথা।`,
                    `No member is sharing a location from this train. If it is on time, it is between ${stationName(before.stationId, lang)} and ${stationName(next.stationId, lang)}.`,
                  )
                : data
                  ? T(
                      `পরের যাত্রা ${formatDate(data.runDate, lang)}, ${clockAt(plan[0].departs ?? 0)}।`,
                      `Next run ${formatDate(data.runDate, lang)}, ${clockAt(plan[0].departs ?? 0)}.`,
                    )
                  : T(`প্রথম স্টেশন ছাড়ে ${clockAt(plan[0].departs ?? 0)}।`, `Leaves its first station at ${clockAt(plan[0].departs ?? 0)}.`)}
            </div>
          </div>
        )}
        <label className="tg">
          <input type="checkbox" checked={sharing} onChange={(e) => toggleShare(e.target.checked)} />
          <span>
            {T('আমি এই ট্রেনে আছি', 'I am on this train')}
            <small>
              {sharing
                ? share.sending
                  ? T(
                      'Location যাচ্ছে। App খোলা আর screen জ্বালানো রাখুন; শেষ স্টেশনে নিজে বন্ধ হবে।',
                      'Your location is being sent. Keep the app open and the screen on; it stops at the last station.',
                    )
                  : T('Location খোঁজা হচ্ছে।', 'Finding your location.')
                : T(
                    'চালু করলে phone-এর location থেকে সদস্যরা ট্রেনটি দেখবেন। App বন্ধ করলে থেমে যাবে।',
                    'Members will see the train from your phone’s location. It stops when you close the app.',
                  )}
            </small>
          </span>
        </label>
      </Head>

      {!wide && (
        <Seg
          bare
          label={T('ট্রেনের তথ্য', 'Train details')}
          value={tab}
          options={[
            ['stops', T('স্টেশন', 'Stations')],
            ['map', T('ম্যাপ', 'Map')],
            ['chat', T('চ্যাট', 'Chat')],
            ['coach', T('বগি', 'Coach')],
          ]}
          onChange={setTab}
        />
      )}

      <div className="cols duo even">
        <div className="stack">
          {shows('stops') && <TrainStops train={train} live={live} track={data?.track ?? []} km={km} minutes={minutes} className="card grow" />}
          {wide && short && coachGuide}
        </div>
        <div className="stack">
          {shows('map') && (
            <section className="card grow">
              <RailMap height={470} route={path} fit={path} focus={at}>
                {({ scale }) => (
                  <>
                    <RouteLabels train={train} km={km} at={live ?? at} scale={scale} />
                    {at && (
                      <span className={live ? 'mk lv' : 'mk lv es'} style={placeAt(live ?? at)}>
                        <Icon name="train" size={16} />
                        {train.number}
                      </span>
                    )}
                  </>
                )}
              </RailMap>
              {!live && planned && <p className="mu sm">{T('এটা সময়সূচির হিসাব, live নয়।', 'This is worked out from the timetable, not live.')}</p>}
              <div className="g2">
                <button
                  type="button"
                  className="b2"
                  onClick={() =>
                    live ? setScreen('3d') : say(T('কেউ এই ট্রেন থেকে location পাঠালে 3D-তে দেখা যাবে।', '3D opens when someone shares a location from this train.'))
                  }
                >
                  <Icon name="play" size={18} /> {T('3D-তে দেখুন', '3D view')}
                </button>
                <button type="button" className="b2" onClick={() => setScreen('day')}>
                  <Icon name="history" size={18} /> {T('দিনের report', 'Day report')}
                </button>
              </div>
            </section>
          )}
          {shows('chat') && (
            <div ref={chatRef}>
              <TrainChat train={train} onTrain={data?.onTrain ?? 0} followers={data?.followers ?? 0} />
            </div>
          )}
          {(wide ? !short : tab === 'coach') && coachGuide}
        </div>
      </div>
    </>
  );
}

function Head({ title, sub, onBack, actions, children }: { title: string; sub: string; onBack: () => void; actions?: ReactNode; children?: ReactNode }) {
  const { T } = useUi();
  return (
    <section className="hero">
      <div className="thead">
        <button type="button" className="ib bk" onClick={onBack} aria-label={T('ফিরে যান', 'Back')}>
          <Icon name="chevron" />
        </button>
        <div className="gr">
          <h1>{title}</h1>
          <div className="mu sm">{sub}</div>
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const overlaps = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Every stop as a dot. Names only where they have room: the next stop and both ends first, then the others. */
function RouteLabels({ train, km, at, scale }: { train: TrainDefinition; km: number | null; at: GeoPoint | null; scale: number }) {
  const { lang } = useUi();
  const path = trainPath(train);
  const { stops, next, names } = useMemo(() => {
    const onPath = path.filter((p) => train.stops.some((s) => s.stationId === p.stationId));
    const following = km === null ? undefined : onPath.find((s) => s.km > km);
    const taken: Box[] = [];
    if (at) {
      const { x, y } = project(at);
      taken.push({ left: x * scale - 46, right: x * scale + 46, top: y * scale - 26, bottom: y * scale + 26 });
    }
    const placed: Array<{ id: string; left: boolean }> = [];
    for (const stop of new Set([following, onPath[0], onPath[onPath.length - 1], ...onPath])) {
      if (!stop) continue;
      const { x, y } = project(stop);
      const width = [...stationName(stop.stationId, lang)].length * 7 + 6;
      for (const left of [false, true]) {
        const from = left ? x * scale - 9 - width : x * scale + 9;
        const box: Box = { left: from, right: from + width, top: y * scale - 9, bottom: y * scale + 9 };
        if (taken.some((t) => overlaps(t, box))) continue;
        taken.push(box);
        placed.push({ id: stop.stationId, left });
        break;
      }
    }
    return { stops: onPath, next: following?.stationId, names: placed };
  }, [path, train, km, at, scale, lang]);
  return (
    <>
      {stops.map((s) => (
        <span key={s.stationId} className={km !== null && s.km <= km ? 'sd' : 'sd n'} style={placeAt(s)} />
      ))}
      {names.map(({ id, left }) => (
        <StationLabel key={id} id={id} className={`${id === next ? 'me' : ''}${left ? ' lf' : ''}`} />
      ))}
    </>
  );
}
