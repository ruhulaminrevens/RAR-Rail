import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BD_TRAIN_TRACKING_PLAY_URL, buildOfficial16318SmsUri } from '../../../shared/booking-window';
import { SEAT_CLASS_LABELS, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { formatClock } from '../../../shared/clock';
import { getStationBoardEntries, locateCoachOnPlatform, type StationBoardEntry } from '../../../shared/station-board';
import type { CoachPosition, FamilyCheckin, TrainDefinition } from '../../../shared/types';
import { Clock } from '../components/Clock';
import { Inp, Seg, Sel } from '../components/fields';
import { Icon } from '../components/Icon';
import { Pick } from '../components/Pick';
import { api } from '../lib/api';
import {
  errorText,
  formatDuration,
  shareOnWhatsApp,
  stationName,
  stationOptions,
  stopOptions,
  trainLabel,
  trainName,
  trainOptions,
} from '../lib/format';
import { loadLastTrain, saveLastTrain } from '../lib/storage';
import { useUi, type Jump } from '../lib/ui';

const ROWS_SHOWN = 7;
const PASSED_AFTER_MIN = 3;

function dhakaNow() {
  const d = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    dow: d.getUTCDay(),
    label: formatClock(`${d.getUTCHours()}:${pad(d.getUTCMinutes())}`),
  };
}

/** Trains still to come first, soonest on top; passed trains after them, latest on top. */
function byRelevance(a: StationBoardEntry, b: StationBoardEntry): number {
  const aPassed = a.deltaMinutes < -PASSED_AFTER_MIN;
  const bPassed = b.deltaMinutes < -PASSED_AFTER_MIN;
  if (aPassed !== bPassed) return aPassed ? 1 : -1;
  return aPassed ? b.deltaMinutes - a.deltaMinutes : a.deltaMinutes - b.deltaMinutes;
}

export function StationBoardPage({ jump }: { jump: Jump }) {
  const { lang, T, online, say, trip } = useUi();
  const [trainNumber, setTrainNumber] = useState(() => jump.train ?? loadLastTrain());
  const train: TrainDefinition | undefined = TRAIN_BY_NUMBER[trainNumber];
  const [coachCode, setCoachCode] = useState(jump.coach ?? '');
  const [stationId, setStationId] = useState(trip.from);
  const [windowMinutes, setWindowMinutes] = useState(180);
  const [showAll, setShowAll] = useState(false);
  const [now, setNow] = useState(dhakaNow);

  const [checkins, setCheckins] = useState<FamilyCheckin[]>([]);
  const [rideTrain, setRideTrain] = useState(trainNumber);
  const [rideStation, setRideStation] = useState(train?.stops[0].stationId ?? '');
  const [delay, setDelay] = useState(0);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(dhakaNow()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!online) return;
    api
      .getCheckins()
      .then((res) => setCheckins(res.checkins))
      .catch(() => {});
  }, [online]);

  const entries = useMemo(
    () => getStationBoardEntries(stationId, now.minutes, now.dow, windowMinutes).sort(byRelevance),
    [stationId, now, windowMinutes],
  );
  const location = train && locateCoachOnPlatform(train, coachCode);

  // Keep the chosen coach visible in the sideways strip, without moving the page itself
  const rakeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rake = rakeRef.current;
    const chosen = rake?.querySelector<HTMLElement>('.cc.on');
    if (rake && chosen) rake.scrollLeft = chosen.offsetLeft - rake.offsetLeft - (rake.clientWidth - chosen.offsetWidth) / 2;
  }, [train, coachCode]);
  const rideDefinition: TrainDefinition | undefined = TRAIN_BY_NUMBER[rideTrain];
  const delayText = delay > 0 ? T(`${delay} মিনিট দেরি`, `${delay} min late`) : T('সময়মতো', 'on time');

  function coachLabel(c: CoachPosition): string {
    const special: Partial<Record<CoachPosition['classCode'], string>> = {
      ENGINE: T('ইঞ্জিন', 'Engine'),
      POWER: T('পাওয়ার', 'Power'),
      DINING: T('খাবার', 'Dining'),
      GUARD: T('গার্ড', 'Guard'),
    };
    return special[c.classCode] ?? c.classCode;
  }

  function coachOption(c: CoachPosition) {
    const label = lang === 'bn' ? c.labelBn : c.classCode in SEAT_CLASS_LABELS ? SEAT_CLASS_LABELS[c.classCode as keyof typeof SEAT_CLASS_LABELS].en : coachLabel(c);
    return { value: c.code, label: `${c.code} · ${label}`, search: `${c.labelBn} ${c.classCode}` };
  }

  function changeTrain(number: string) {
    saveLastTrain(number);
    setTrainNumber(number);
  }

  function changeRide(number: string) {
    setRideTrain(number);
    const { stops } = TRAIN_BY_NUMBER[number];
    if (!stops.some((s) => s.stationId === rideStation)) setRideStation(stops[0].stationId);
  }

  async function sendCheckin(e: FormEvent) {
    e.preventDefault();
    if (!online) {
      say(T('অবস্থান জানাতে ইন্টারনেট আর লগইন লাগবে।', 'Sharing your position needs the internet and a signed-in account.'));
      return;
    }
    if (!rideDefinition) {
      say(T('আগে ট্রেন বাছুন।', 'Choose the train first.'));
      return;
    }
    setSending(true);
    try {
      const res = await api.createCheckin({ trainNumber: rideTrain, stationId: rideStation, delayMinutes: delay, note });
      setCheckins((prev) => [res.checkin, ...prev]);
      setNote('');
      say(T('পরিবারকে জানানো হয়েছে।', 'Your family has been told.'));
    } catch (err) {
      say(errorText(err, T));
    } finally {
      setSending(false);
    }
  }

  const checkinText = [
    trainLabel(rideTrain, lang),
    T(`এখন ${stationName(rideStation, 'bn')}`, `Now at ${stationName(rideStation, 'en')}`) + `, ${delayText}`,
    note.trim(),
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <>
      <div className="ph">
        <h1>{T('বোর্ড ও বগি পজিশন', 'Board and coach position')}</h1>
        <p className="mu">
          {T('ট্রেন থামার আগেই ঠিক জায়গায় দাঁড়ান। অফলাইনেও কাজ করে।', 'Stand in the right place before the train stops. Works offline too.')}
        </p>
      </div>

      <section className="card">
        <div className="ph">
          <h2>{T('আপনার বগি কোথায় থামবে', 'Where your coach stops')}</h2>
          <p className="mu sm">
            {train?.rakeType ?? T('ট্রেন আর টিকিটে লেখা বগি বাছুন।', 'Choose your train and the coach printed on your ticket.')}
          </p>
        </div>
        <div className="g2">
          <Pick
            kind="train"
            wide
            label={T('ট্রেন', 'Train')}
            placeholder={T('ট্রেন বাছুন', 'Choose a train')}
            value={trainNumber}
            options={trainOptions(lang, trip.from, trip.to)}
            onChange={changeTrain}
          />
          {train && (
            <Pick
              wide
              allowOther
              label={T('আপনার বগি', 'Your coach')}
              placeholder={T('বগি বাছুন', 'Choose a coach')}
              value={coachCode}
              options={train.coaches.filter((c) => c.classCode !== 'ENGINE').map(coachOption)}
              onChange={setCoachCode}
            />
          )}
        </div>
        {train && train.coaches.length > 0 && (
          <div className="rake" ref={rakeRef}>
            {train.coaches.map((c) => {
              const engine = c.classCode === 'ENGINE';
              return (
                <button
                  key={c.code}
                  type="button"
                  className={`cc${engine ? ' lo' : ''}${c.code === coachCode ? ' on' : ''}`}
                  aria-pressed={c.code === coachCode}
                  disabled={engine}
                  style={engine ? { opacity: 1 } : undefined}
                  onClick={() => setCoachCode(c.code)}
                >
                  <b>{engine ? coachLabel(c) : c.code}</b>
                  {engine ? '' : coachLabel(c)}
                </button>
              );
            })}
          </div>
        )}
        {train && coachCode && !location && (
          <div className="note a">
            <Icon name="info" />
            <div>
              {T(
                `${coachCode} বগির জায়গা app-এর জানা নেই। স্টেশনের display বা coach-এর গায়ের লেখা দেখে নিন।`,
                `The app does not know where coach ${coachCode} stops. Check the station display or the letters on the coach.`,
              )}
            </div>
          </div>
        )}
        {location && (
          <>
            <div className="plat">
              <em style={{ left: `${10 + (location.positionFromEngine / Math.max(1, location.totalCoaches - 1)) * 80}%` }}>
                {location.coach.code}
              </em>
            </div>
            <div className="row sb sm mu">
              <span>{T('ইঞ্জিনের দিক', 'Engine end')}</span>
              <span>{T('প্ল্যাটফর্মের শেষ', 'Far end of the platform')}</span>
            </div>
            <div className="note g">
              <Icon name="pin" />
              <div>
                <b>
                  {T(
                    `${location.coach.code} থামবে ${location.platformZoneBn}`,
                    `${location.coach.code} stops at: ${location.platformZoneEn}`,
                  )}
                </b>
                <div>
                  {T(
                    `ইঞ্জিন থেকে ${location.positionFromEngine} নম্বর, মোট ${location.totalCoaches}টি। কখনো ট্রেন উল্টো দিকে লাগে, ইঞ্জিনের দিক দেখে নিন।`,
                    `Number ${location.positionFromEngine} from the engine, ${location.totalCoaches} in total. Trains are sometimes reversed, so check which end the engine is on.`,
                  )}
                </div>
                <div>
                  {T(
                    'এটা বগির সাধারণ সাজানো। এই ট্রেনে আজ আলাদা হতে পারে।',
                    'This is the usual order of coaches. It can differ on this train today.',
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      <div className="cols ch">
        <section className="card">
          <div className="row sb wr">
            <h2>{T('স্টেশন বোর্ড', 'Station board')}</h2>
            <span className="tag num">{T(`ঢাকা সময় ${now.label}`, `Dhaka time ${now.label}`)}</span>
          </div>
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
          {entries.length === 0 ? (
            <p className="mu">
              {T(
                'এই সময়সীমায় কোনো নির্ধারিত ট্রেন নেই। ±3 ঘণ্টা বা সারাদিন বেছে দেখুন।',
                'No scheduled train in this range. Try ±3 hours or the full day.',
              )}
            </p>
          ) : (
            <div>
              {(showAll ? entries : entries.slice(0, ROWS_SHOWN)).map((entry) => (
                <BoardRow key={entry.trainNumber} entry={entry} />
              ))}
            </div>
          )}
          {entries.length > ROWS_SHOWN && (
            <button type="button" className="b2" onClick={() => setShowAll(!showAll)}>
              {showAll
                ? T('কম দেখান', 'Show fewer')
                : T(`আরও ${entries.length - ROWS_SHOWN}টি ট্রেন দেখুন`, `Show ${entries.length - ROWS_SHOWN} more`)}
            </button>
          )}
          <p className="mu sm">{T('সময়সূচি থেকে, live অবস্থান নয়।', 'From the timetable, not live positions.')}</p>
        </section>

        <div className="col">
          <section className="card">
            <div className="ph">
              <h2>{T('আমি ট্রেনে আছি', "I'm on the train")}</h2>
              <p className="mu sm">
                {T('অবস্থান আর দেরি জানান। শুধু অনুমোদিত সদস্যরা দেখবে।', 'Share where you are and the delay. Only approved members see it.')}
              </p>
            </div>
            <form className="net" onSubmit={sendCheckin}>
              <div className="g2">
                <Pick
                  kind="train"
                  wide
                  label={T('ট্রেন', 'Train')}
                  placeholder={T('ট্রেন বাছুন', 'Choose a train')}
                  value={rideTrain}
                  options={trainOptions(lang, trip.from, trip.to)}
                  onChange={changeRide}
                />
                {rideDefinition && (
                  <Sel
                    wide
                    label={T('এখন যে স্টেশনে', 'Station now')}
                    value={rideStation}
                    options={stopOptions(rideDefinition, lang, [], true)}
                    onChange={setRideStation}
                  />
                )}
              </div>
              <Seg
                label={T('কত মিনিট দেরি', 'Minutes late')}
                value={delay}
                options={[
                  [0, T('সময়মতো', 'On time')],
                  [10, '10'],
                  [30, '30'],
                  [60, '60'],
                ]}
                onChange={setDelay}
              />
              <div className="g2">
                <Inp
                  label={T('ঠিক কত মিনিট', 'Exact minutes')}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={1440}
                  value={delay}
                  onChange={(v) => setDelay(Math.max(0, Math.min(1440, Math.floor(Number(v) || 0))))}
                />
                <Inp
                  label={T('ছোট বার্তা', 'Short note')}
                  value={note}
                  maxLength={200}
                  onChange={setNote}
                  placeholder={T('স্টেশনে নিতে আসো', 'Pick me up')}
                />
              </div>
              <button type="submit" className="b1" disabled={sending}>
                <Icon name="share" /> {T('পরিবারকে জানান', 'Tell the family')}
              </button>
              <button type="button" className="b2" disabled={!rideDefinition} onClick={() => shareOnWhatsApp(checkinText)}>
                <Icon name="whatsapp" /> {T('WhatsApp-এ পাঠান', 'Send on WhatsApp')}
              </button>
            </form>
          </section>

          <section className="card">
            <h2>{T('পরিবারের কে কোথায়', 'Who is where')}</h2>
            {checkins.length === 0 ? (
              <p className="mu">{T('এখনো কেউ অবস্থান জানায়নি।', 'Nobody has shared a position yet.')}</p>
            ) : (
              <div>
                {checkins.map((c) => (
                  <div key={c.id} className="li">
                    <span className="mark">
                      <Icon name="pin" />
                    </span>
                    <div className="gr">
                      <b>
                        {c.userName} · {stationName(c.stationId, lang)}
                      </b>
                      <div className="mu sm">
                        {trainLabel(c.trainNumber, lang)} · {timeAgo(c.createdAt)}
                        {c.note && <div>{c.note}</div>}
                      </div>
                    </div>
                    <span className={c.delayMinutes > 0 ? 'tag a' : 'tag g'}>
                      {c.delayMinutes > 0 ? T(`${c.delayMinutes} মি দেরি`, `${c.delayMinutes}m late`) : T('সময়মতো', 'On time')}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="g2">
              <a className="b2" href={rideTrain || trainNumber ? buildOfficial16318SmsUri(rideTrain || trainNumber) : 'sms:16318'}>
                <Icon name="message" /> 16318 SMS
              </a>
              <a className="b2" href={BD_TRAIN_TRACKING_PLAY_URL} target="_blank" rel="noopener noreferrer">
                <Icon name="external" /> BD Train Tracking
              </a>
            </div>
          </section>
        </div>
      </div>
    </>
  );

  function timeAgo(iso: string): string {
    const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
    if (minutes < 1) return T('এইমাত্র', 'just now');
    if (minutes < 1440) return T(`${formatDuration(minutes, T)} আগে`, `${formatDuration(minutes, T)} ago`);
    return T(`${Math.floor(minutes / 1440)} দিন আগে`, `${Math.floor(minutes / 1440)}d ago`);
  }
}

function BoardRow({ entry }: { entry: StationBoardEntry }) {
  const { lang, T } = useUi();
  const train = TRAIN_BY_NUMBER[entry.trainNumber];
  const { stops } = train;
  const gap = formatDuration(Math.abs(entry.deltaMinutes), T);
  let tag: [string, string];
  if (entry.isOffDay) tag = ['tag r', T('আজ বন্ধ', 'Off today')];
  else if (entry.status === 'AT_STATION') tag = ['tag a', T('স্টেশনে', 'Due now')];
  else if (entry.deltaMinutes < 0) tag = ['tag', T(`${gap} আগে`, `${gap} ago`)];
  else tag = ['tag g', T(`${gap} পর`, `in ${gap}`)];
  return (
    <div className="li">
      <b className="when">
        <Clock time={entry.departure ?? entry.arrival} />
      </b>
      <div className="gr">
        <b>
          {trainName(train, lang)} ({entry.trainNumber})
        </b>
        <div className="mu sm">
          {stationName(stops[0].stationId, lang)} → {stationName(stops[stops.length - 1].stationId, lang)}
          {entry.arrival && entry.departure && entry.arrival !== entry.departure && T(` · পৌঁছায় ${formatClock(entry.arrival)}`, ` · arrives ${formatClock(entry.arrival)}`)}
          {!entry.departure && T(' · শেষ স্টেশন', ' · last stop')}
        </div>
      </div>
      <span className={tag[0]}>{tag[1]}</span>
    </div>
  );
}
