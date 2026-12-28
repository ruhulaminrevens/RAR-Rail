import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BD_TRAIN_TRACKING_PLAY_URL,
  buildOfficial16318SmsUri,
  buildOfficialPortalUrl,
  calculateBookingWindow,
  formatCountdownParts,
  type BookingRuleMode,
} from '../../../shared/booking-window';
import { findTrainsBetween, formatFare, quoteFare, STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { formatClock } from '../../../shared/clock';
import { resolveOriginDateForBoarding } from '../../../shared/planner';
import { getLegTimes, toMinutes, type LegTimes } from '../../../shared/rail-facts';
import type { SeatClassCode, TrainDefinition, TripWatch } from '../../../shared/types';
import { Clock } from '../components/Clock';
import { Inp, Seg, Sel } from '../components/fields';
import { Pick, Star } from '../components/Pick';
import { Robot } from '../components/Robot';
import { Icon } from '../components/Icon';
import { CHAT_EXAMPLES } from '../lib/chat-text';
import { api } from '../lib/api';
import {
  classOptions,
  errorText,
  formatDate,
  formatDuration,
  pickCoach,
  stationName,
  stationOptions,
  trainLabel,
  trainName,
  weekday,
} from '../lib/format';
import { loadVaultTickets } from '../lib/storage';
import { useFavourites } from '../lib/trains';
import { useUi } from '../lib/ui';

const SEAT_CHOICES = [
  [1, '1'],
  [2, '2'],
  [3, '3'],
  [4, '4'],
] as const;

const TRAINS_SHOWN = 3;
/** The countdown track covers this many days before opening. */
const TRACK_MS = 7 * 24 * 60 * 60 * 1000;

type SortKey = 'departure' | 'duration' | 'daytime' | 'favourite';

export function HomePage() {
  const { lang, T, trip, setTrip, online, user, say, go, openChat } = useUi();
  const [now, setNow] = useState(() => new Date());
  const [watches, setWatches] = useState<TripWatch[]>([]);
  const [sort, setSort] = useState<SortKey>('departure');
  const [showAll, setShowAll] = useState(false);
  const [question, setQuestion] = useState('');
  const favourites = useFavourites();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!online) return;
    api
      .getWatches()
      .then((res) => setWatches(res.watches))
      .catch(() => {});
  }, [online]);

  const legs = useMemo(
    () =>
      findTrainsBetween(trip.from, trip.to).flatMap((train) => {
        const leg = getLegTimes(train, trip.from, trip.to);
        return leg ? [{ train, leg }] : [];
      }),
    [trip.from, trip.to],
  );
  const sorted = useMemo(
    () =>
      legs
        .filter(({ train, leg }) => (sort !== 'daytime' || !leg.overnight) && (sort !== 'favourite' || favourites.includes(train.number)))
        .sort((a, b) =>
          sort === 'duration'
            ? a.leg.minutes - b.leg.minutes
            : toMinutes(a.leg.departure) - toMinutes(b.leg.departure),
        ),
    [legs, sort, favourites],
  );

  const fromStation = STATION_BY_ID[trip.from];
  const toStation = STATION_BY_ID[trip.to];
  const zone = legs[0]?.train.zone ?? toStation.zone;
  const bookingWindow = calculateBookingWindow(trip.date, zone, now, trip.rule);
  const parts = formatCountdownParts(bookingWindow.msUntilOpen);
  const opened = bookingWindow.isOpenNow || bookingWindow.isPastJourney;
  const progress = opened ? 100 : Math.max(3, Math.min(97, 100 - (bookingWindow.msUntilOpen / TRACK_MS) * 100));
  const route = `${stationName(trip.from, lang)} → ${stationName(trip.to, lang)}`;
  const portalUrl = buildOfficialPortalUrl(fromStation, toStation, trip.date, trip.cls);
  const hasTicket = useMemo(() => loadVaultTickets().some((t) => t.journeyDate === trip.date), [trip.date]);
  const tripWatches = watches.filter(
    (w) => w.journeyDate === trip.date && w.fromStationId === trip.from && w.toStationId === trip.to,
  );
  const hasOfficialFare = legs.some(({ train }) =>
    train.classes.some((c) => quoteFare(train, trip.from, trip.to, c)?.official),
  );

  async function saveWatch(train: TrainDefinition) {
    if (!online) {
      say(T('এলার্ট সেভ করতে ইন্টারনেট আর লগইন লাগবে।', 'Saving an alert needs the internet and a signed-in account.'));
      return;
    }
    if (tripWatches.some((w) => w.trainNumber === train.number)) {
      say(T('এই ট্রেনের এলার্ট আগে থেকেই সেভ করা আছে।', 'An alert for this train is already saved.'));
      return;
    }
    try {
      const res = await api.createWatch({
        trainNumber: train.number,
        fromStationId: trip.from,
        toStationId: trip.to,
        journeyDate: trip.date,
        classCode: trip.cls,
        qty: trip.seats,
        notifyTelegram: true,
      });
      setWatches((prev) => [res.watch, ...prev]);
      say(
        T(
          'এলার্ট সেভ হয়েছে। টিকিট খোলার 15 ও 5 মিনিট আগে বার্তা যাবে।',
          'Alert saved. Messages go out 15 and 5 minutes before tickets open.',
        ),
      );
    } catch (err) {
      say(errorText(err, T));
    }
  }

  async function deleteWatch(id: string) {
    try {
      await api.deleteWatch(id);
      setWatches((prev) => prev.filter((w) => w.id !== id));
    } catch (err) {
      say(errorText(err, T));
    }
  }

  function askQuestion(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    openChat(question);
    setQuestion('');
  }

  const steps: Array<{ title: string; detail: string; state: '' | 'ok' | 'nw'; action?: [string, () => void] }> = [
    { title: T('পরিকল্পনা', 'Plan'), detail: route, state: 'ok' },
    {
      title: T('এলার্ট', 'Alert'),
      detail: tripWatches.length
        ? T(`${tripWatches.length}টি সেভ আছে, 15 ও 5 মিনিট আগে`, `${tripWatches.length} saved, 15 and 5 min before`)
        : T('এই যাত্রার এলার্ট সেভ হয়নি', 'No alert saved for this journey'),
      state: tripWatches.length ? 'ok' : opened ? '' : 'nw',
    },
    {
      title: T('টিকিট খুলবে', 'Tickets open'),
      detail: bookingWindow.opensAtDhakaLabel,
      state: opened ? 'ok' : tripWatches.length ? 'nw' : '',
    },
    {
      title: T('সিট ও টিকিট', 'Seats and ticket'),
      detail: T('সিটের পছন্দ তৈরি রাখুন', 'Prepare your seat choices'),
      state: hasTicket ? 'ok' : bookingWindow.isOpenNow ? 'nw' : '',
      action: [T('খুলুন', 'Open'), () => go('seat')],
    },
    {
      title: T('যাত্রা', 'Journey'),
      detail: hasTicket ? T('টিকিট ভল্টে আছে', 'Ticket is in the vault') : formatDate(trip.date, lang),
      state: hasTicket ? 'nw' : '',
      action: [T('ভল্ট', 'Vault'), () => go('vault')],
    },
  ];

  const status: Record<TripWatch['status'], [string, string]> = {
    active: ['tag g', T('চালু', 'Active')],
    notified: ['tag b', T('এলার্ট গেছে', 'Alert sent')],
    booked: ['tag g', T('বুক হয়েছে', 'Booked')],
    expired: ['tag', T('মেয়াদ শেষ', 'Expired')],
  };

  return (
    <>
      <section className="hero" aria-label={T('টিকিট খোলার কাউন্টডাউন', 'Ticket opening countdown')}>
        <div className="herog">
          <div className="net">
            <div className="row sb wr">
              <h1>
                {bookingWindow.isPastJourney
                  ? T('তারিখ পেরিয়ে গেছে', 'This date has passed')
                  : bookingWindow.isOpenNow
                    ? T('টিকিট এখন খোলা আছে', 'Tickets are open now')
                    : T('টিকিট খুলতে বাকি', 'Tickets open in')}
              </h1>
              <span className="tag a">
                {T(`${bookingWindow.advanceDays} দিন আগে খোলে`, `Opens ${bookingWindow.advanceDays} days ahead`)}
              </span>
            </div>
            {!opened && (
              <div className="flaps num" role="timer">
                <Flap value={String(parts.days)} label={T('দিন', 'days')} />
                <Flap value={parts.hours} label={T('ঘণ্টা', 'hours')} />
                <Flap value={parts.minutes} label={T('মিনিট', 'min')} />
                <Flap value={parts.seconds} label={T('সেকেন্ড', 'sec')} last />
              </div>
            )}
            <div className="trk" aria-hidden="true">
              <i style={{ width: `${progress}%` }} />
              <em style={{ left: `${progress}%` }}>
                <Icon name="train" size={18} />
              </em>
            </div>
            <div className="row sb wr sm">
              <span>
                <span className="mu">{T('খোলার সময়', 'Opens at')}</span> <b>{bookingWindow.opensAtDhakaLabel}</b>
              </span>
              <span>
                <span className="mu">{T('যাত্রা', 'Journey')}</span>{' '}
                <b>
                  {route} · {formatDate(trip.date, lang)}
                </b>
              </span>
              <span className="mu">{T(bookingWindow.ruleLabelBn, bookingWindow.ruleLabelEn)}</span>
            </div>
            <div className="bt">
              <a className="b1 hb" href={portalUrl} target="_blank" rel="noopener noreferrer">
                <Icon name="external" /> {T('অফিশিয়াল পোর্টাল', 'Official portal')}
              </a>
              {legs[0] && (
                <a className="b2 ho" href={buildOfficial16318SmsUri(legs[0].train.number)}>
                  <Icon name="message" /> 16318 SMS
                </a>
              )}
              <a className="b2 ho" href={BD_TRAIN_TRACKING_PLAY_URL} target="_blank" rel="noopener noreferrer">
                <Icon name="pin" /> {T('ট্রেন কোথায়', 'Track train')}
              </a>
            </div>
          </div>
          <div className="net">
            <h2>{T('এই যাত্রার ধাপ', 'Steps for this journey')}</h2>
            <ol className="steps">
              {steps.map((step, i) => (
                <li key={step.title}>
                  <span className={`sn ${step.state}`}>{step.state === 'ok' ? <Icon name="check" size={16} /> : i + 1}</span>
                  <span className="step">
                    <b>{step.title}</b>
                    <span className="mu sm">{step.detail}</span>
                  </span>
                  {step.action && (
                    <button type="button" className="b2 ho" onClick={step.action[1]}>
                      {step.action[0]}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <div className="cols c2">
        <div className="col">
          <section className="card">
            <div className="row sb">
              <h2>{T('রুট ও ট্রেন খুঁজুন', 'Find a train')}</h2>
              <button type="button" className="b3" onClick={() => setTrip({ from: trip.to, to: trip.from })}>
                <Icon name="swap" /> {T('অদলবদল', 'Swap')}
              </button>
            </div>
            <Pick kind="station" label={T('যাত্রা শুরু', 'From')} placeholder={T('স্টেশন বাছুন', 'Choose a station')} value={trip.from} options={stationOptions(lang)} onChange={(from) => setTrip({ from })} />
            <Pick kind="station" label={T('গন্তব্য', 'To')} placeholder={T('স্টেশন বাছুন', 'Choose a station')} value={trip.to} options={stationOptions(lang)} onChange={(to) => setTrip({ to })} />
            <div className="g2">
              <Inp
                className="wide"
                label={T('যাত্রার তারিখ', 'Journey date')}
                type="date"
                required
                value={trip.date}
                onChange={(date) => date && setTrip({ date })}
              />
              <Sel
                wide
                label={T('আসনের শ্রেণি', 'Seat class')}
                value={trip.cls}
                options={classOptions(lang)}
                onChange={(cls) => setTrip({ cls: cls as SeatClassCode })}
              />
            </div>
            <Seg
              label={T('যাত্রী সংখ্যা (এক ID-তে 1–4)', 'Passengers (1–4 per ID)')}
              value={trip.seats}
              options={SEAT_CHOICES}
              onChange={(seats) => setTrip({ seats })}
            />
            <Sel
              label={T('বুকিং নিয়ম', 'Booking rule')}
              value={trip.rule}
              options={[
                { value: 'auto_jan2027_7day', label: T('অটো (1 জানু 2027 থেকে 7 দিন)', 'Auto (7 days from 1 Jan 2027)') },
                { value: 'force_7day', label: T('7 দিনের নিয়ম (সকাল 8টা)', '7-day rule (8 AM)') },
                { value: 'eid_shift', label: T('ঈদ শিফট (পশ্চিম 8AM / পূর্ব 2PM)', 'Eid shift (West 8AM / East 2PM)') },
                { value: 'force_10day', label: T('পুরোনো 10 দিনের নিয়ম', 'Old 10-day rule') },
              ]}
              onChange={(rule) => setTrip({ rule: rule as BookingRuleMode })}
            />
          </section>

          {favourites.length > 0 && (
            <section className="card">
              <h2>{T('পছন্দের ট্রেন', 'Favourite trains')}</h2>
              <div>
                {favourites.map((number) => (
                  <FavouriteRow key={number} train={TRAIN_BY_NUMBER[number]} />
                ))}
              </div>
            </section>
          )}

          <section className="card">
            <div className="row">
              <Robot size={44} face />
              <div className="gr">
                <h2>RAR AI</h2>
                <p className="mu sm">
                  {T('ট্রেন, বগি, টিকিট খোলার সময় বা স্টেশন বোর্ড জিজ্ঞাসা করুন', 'Ask about trains, coaches, opening times or a station board')}
                </p>
              </div>
            </div>
            <form className="row" onSubmit={askQuestion}>
              <input
                className="in gr"
                aria-label={T('আপনার প্রশ্ন', 'Your question')}
                placeholder={T('ঢাকা থেকে রাজশাহী ট্রেন কখন?', 'Trains from Dhaka to Rajshahi?')}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button type="submit" className="b1">
                {T('জিজ্ঞাসা', 'Ask')}
              </button>
            </form>
            <div className="chips">
              {CHAT_EXAMPLES.map((q) => (
                <button key={q} type="button" className="chip" onClick={() => openChat(q)}>
                  {q}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="col">
          <section className="net">
            <div className="row sb wr">
              <h2>
                {T('পাওয়া ট্রেন', 'Trains')} <span className="mu">{sorted.length}</span>
              </h2>
              <span className="mu sm">
                {hasOfficialFare
                  ? T('~ ছাড়া ভাড়া অফিশিয়াল, ~ মানে আনুমানিক', 'Fares without ~ are official, ~ is an estimate')
                  : T('ভাড়া আনুমানিক, পোর্টালে মিলিয়ে নিন', 'Fares are estimates, check the portal')}
              </span>
            </div>
            <div className="chips" role="group" aria-label={T('ট্রেন সাজান', 'Sort trains')}>
              {(
                [
                  ['departure', T('ছাড়ার সময়', 'Departure')],
                  ['duration', T('কম সময় লাগে', 'Fastest')],
                  ['daytime', T('শুধু দিনের ট্রেন', 'Daytime only')],
                  ['favourite', T('পছন্দের', 'Favourites')],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={sort === key ? 'chip on' : 'chip'}
                  aria-pressed={sort === key}
                  onClick={() => setSort(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            {sorted.length === 0 && (
              <div className="card">
                <p>
                  {sort === 'favourite' && legs.length > 0
                    ? T('এই রুটে আপনার পছন্দের কোনো ট্রেন নেই। ট্রেনের পাশের তারায় চাপ দিলে এখানে আসবে।', 'None of your favourites runs here. Tap the star next to a train to add it.')
                    : legs.length > 0
                    ? T('এই রুটে দিনের ট্রেন নেই। “ছাড়ার সময়” বেছে সব ট্রেন দেখুন।', 'No daytime train here. Choose “Departure” to see all.')
                    : T(
                        'এই দুটি স্টেশনের মধ্যে সরাসরি ট্রেন পাওয়া যায়নি। কাছাকাছি বড় জংশন বেছে চেষ্টা করুন।',
                        'No direct train between these stations. Try a nearby junction.',
                      )}
                </p>
              </div>
            )}
          </section>

          {(showAll ? sorted : sorted.slice(0, TRAINS_SHOWN)).map(({ train, leg }) => (
            <TrainCard
              key={train.number}
              train={train}
              leg={leg}
              saved={tripWatches.some((w) => w.trainNumber === train.number)}
              onSave={() => void saveWatch(train)}
            />
          ))}
          {sorted.length > TRAINS_SHOWN && (
            <button type="button" className="b2 wide" onClick={() => setShowAll(!showAll)}>
              {showAll
                ? T('কম দেখান', 'Show fewer')
                : T(`আরও ${sorted.length - TRAINS_SHOWN}টি ট্রেন দেখুন`, `Show ${sorted.length - TRAINS_SHOWN} more`)}
            </button>
          )}

          {online && user && (
            <section className="card">
              <div className="row sb wr">
                <h2>
                  {T('আমার সেভ করা এলার্ট', 'My saved alerts')}{' '}
                  <span className="mu">
                    {watches.length} / {user.maxActiveWatches}
                  </span>
                </h2>
                {user.telegramChatId ? (
                  <span className="tag g">
                    <Icon name="check" size={15} /> {T('Telegram যুক্ত', 'Telegram linked')}
                  </span>
                ) : (
                  <button type="button" className="b3" onClick={() => go('settings')}>
                    <Icon name="bell" /> {T('বার্তা চালু করুন', 'Turn on messages')}
                  </button>
                )}
              </div>
              {watches.length === 0 ? (
                <p className="mu">
                  {T('কোনো এলার্ট সেভ করা নেই। উপরের যেকোনো ট্রেনে “এলার্ট” চাপুন।', 'No alerts yet. Tap “Alert” on any train above.')}
                </p>
              ) : (
                <div>
                  {watches.map((w) => (
                    <div key={w.id} className="li">
                      <div className="gr">
                        <b>{trainLabel(w.trainNumber, lang)}</b>
                        <div className="mu sm">
                          {stationName(w.fromStationId, lang)} → {stationName(w.toStationId, lang)} · {formatDate(w.journeyDate)} ·{' '}
                          {w.classCode} · {T(`${w.qty} সিট`, `${w.qty} seats`)}
                        </div>
                      </div>
                      <span className={status[w.status][0]}>{status[w.status][1]}</span>
                      <button
                        type="button"
                        className="ib"
                        onClick={() => void deleteWatch(w.id)}
                        aria-label={T(`${w.trainNumber} এলার্ট মুছুন`, `Delete alert for ${w.trainNumber}`)}
                      >
                        <Icon name="trash" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

/** One marked train. Tapping it shows that train's journey; on another route it opens its whole route. */
function FavouriteRow({ train }: { train: TrainDefinition }) {
  const { lang, T, trip, setTrip } = useUi();
  const first = train.stops[0];
  const last = train.stops[train.stops.length - 1];
  const leg = getLegTimes(train, trip.from, trip.to);
  return (
    <div className="li fav">
      <button type="button" className="gr" onClick={() => !leg && setTrip({ from: first.stationId, to: last.stationId })}>
        <b>
          {train.number} · {trainName(train, lang)}
        </b>
        <span className="mu sm">
          {leg
            ? `${stationName(trip.from, lang)} ${formatClock(leg.departure)} → ${stationName(trip.to, lang)} ${formatClock(leg.arrival)}`
            : `${stationName(first.stationId, lang)} ${formatClock(first.departure)} → ${stationName(last.stationId, lang)} ${formatClock(last.arrival)}`}
          {train.offDay !== null && T(` · বন্ধ ${weekday(train.offDay, 'bn')}`, ` · off ${weekday(train.offDay, 'en')}`)}
        </span>
      </button>
      <Star number={train.number} />
    </div>
  );
}

function Flap({ value, label, last }: { value: string; label: string; last?: boolean }) {
  return (
    <div className={last ? 'flap l' : 'flap'}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function TrainCard({
  train,
  leg,
  saved,
  onSave,
}: {
  train: TrainDefinition;
  leg: LegTimes;
  saved: boolean;
  onSave: () => void;
}) {
  const { lang, T, trip, setTrip, go } = useUi();
  const [open, setOpen] = useState(false);
  const origin = resolveOriginDateForBoarding(train, trip.from, trip.date);
  const between = train.stops.filter((s) => s.seq > leg.from.seq && s.seq < leg.to.seq);
  const distance = leg.to.distanceKm - leg.from.distanceKm;
  const hubs = train.priorityHubIds.map((id) => stationName(id, lang)).join(', ');
  const portalUrl = buildOfficialPortalUrl(STATION_BY_ID[trip.from], STATION_BY_ID[trip.to], trip.date, trip.cls);

  return (
    <article className="card">
      <div className="row tp">
        <span className="tno">{train.number}</span>
        <div className="gr">
          <h3>{trainName(train, lang)}</h3>
          <div className="mu sm">
            {train.zone === 'west' ? T('পশ্চিমাঞ্চল', 'West zone') : T('পূর্বাঞ্চল', 'East zone')} · {train.rakeType} ·{' '}
            {train.offDay === null
              ? T('প্রতিদিন চলে', 'Runs daily')
              : T(`বন্ধ ${weekday(train.offDay, 'bn')}বার`, `Off on ${weekday(train.offDay, 'en')}`)}
          </div>
        </div>
        {!origin.runsOnOriginDate && <span className="tag r">{T('এই দিন বন্ধ', 'Off this day')}</span>}
        {leg.overnight && (
          <span className="tag b">
            <Icon name="moon" size={15} /> {T('রাতের ট্রেন', 'Overnight')}
          </span>
        )}
        <Star number={train.number} />
      </div>

      <div className="tl">
        <div>
          <b>
            <Clock time={leg.departure} />
          </b>
          <span className="mu sm">{stationName(trip.from, lang)}</span>
        </div>
        <div className="ln">
          {formatDuration(leg.minutes, T)}
          {between.map((s) => (
            <u
              key={s.stationId}
              className={train.priorityHubIds.includes(s.stationId) ? 'h' : ''}
              style={{ left: `${((s.distanceKm - leg.from.distanceKm) / distance) * 100}%` }}
            />
          ))}
        </div>
        <div style={{ textAlign: 'right' }}>
          <b>
            <Clock time={leg.arrival} />
          </b>
          <span className="mu sm">{stationName(trip.to, lang)}</span>
        </div>
      </div>

      <div className="fares">
        {train.classes.map((c) => (
          <button
            key={c}
            type="button"
            className={c === trip.cls ? 'fare on' : 'fare'}
            aria-pressed={c === trip.cls}
            onClick={() => setTrip({ cls: c })}
          >
            <b>{formatFare(quoteFare(train, trip.from, trip.to, c))}</b>
            {c}
          </button>
        ))}
      </div>

      <div className="sm mu">
        {origin.boardingDayOffset > 0 && (
          <div>
            {T(
              `মূল ট্রেন ${formatDate(origin.originDateIso)} তারিখে ছাড়ে।`,
              `The train leaves its first station on ${formatDate(origin.originDateIso)}.`,
            )}
          </div>
        )}
        {T('প্রধান স্প্লিট হাব: ', 'Main split hubs: ')}
        {hubs || T('নেই', 'none')}
      </div>

      <a className="b1 wide" href={portalUrl} target="_blank" rel="noopener noreferrer">
        <Icon name="external" /> {T('পোর্টালে টিকিট দেখুন', 'See tickets on the portal')}
      </a>
      <div className="acts">
        <button type="button" className="act" onClick={onSave}>
          <Icon name={saved ? 'check' : 'bell'} />
          {saved ? T('সেভ আছে', 'Saved') : T('এলার্ট', 'Alert')}
        </button>
        <button type="button" className="act" onClick={() => go('seat', { train: train.number })}>
          <Icon name="seat" />
          {T('সিট সহকারী', 'Seats')}
        </button>
        <button
          type="button"
          className="act"
          onClick={() =>
            go('split', {
              train: train.number,
              from: trip.from,
              to: trip.to,
              date: trip.date,
              cls: trip.cls,
              seats: trip.seats,
            })
          }
        >
          <Icon name="split" />
          {T('ব্রেক জার্নি', 'Split')}
        </button>
        <button
          type="button"
          className="act"
          onClick={() => go('board', { train: train.number, coach: pickCoach(train, '', trip.cls) })}
        >
          <Icon name="coach" />
          {T('বগি পজিশন', 'Coach')}
        </button>
        <button type="button" className="act" onClick={() => setOpen(!open)} aria-expanded={open}>
          <Icon name="pin" />
          {open ? T('বন্ধ করুন', 'Close') : T('সব স্টেশন', 'All stops')}
        </button>
        <a className="act" href={buildOfficial16318SmsUri(train.number)}>
          <Icon name="message" />
          {T('SMS ট্র্যাক', 'SMS track')}
        </a>
      </div>
      {open && (
        <ol className="stops">
          {train.stops.map((s) => (
            <li key={s.stationId} className={s.seq >= leg.from.seq && s.seq <= leg.to.seq ? 'on' : 'off'}>
              <span className="num">{formatClock(s.departure ?? s.arrival)}</span>
              <i />
              <span>{stationName(s.stationId, lang)}</span>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
