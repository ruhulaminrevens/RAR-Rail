import { useState } from 'react';
import { buildOfficial16318SmsUri, BD_TRAIN_TRACKING_PLAY_URL } from '../../../../shared/booking-window';
import { formatFare, quoteFare } from '../../../../shared/br-data';
import { formatClock } from '../../../../shared/clock';
import { resolveOriginDateForBoarding } from '../../../../shared/planner';
import type { SeatClassCode } from '../../../../shared/types';
import { inSlot, SLOTS, type TrainOnRoute } from '../../lib/booking';
import { className, formatDate, formatDuration, pickCoach, stationName, trainName, weekday, type Option } from '../../lib/format';
import { useFavourites } from '../../lib/trains';
import { useUi } from '../../lib/ui';
import { Clock } from '../Clock';
import { Sel } from '../fields';
import { Icon } from '../Icon';
import { Star } from '../Pick';
import { Ways, type SeatBook } from './Ways';

/** The colour group of a class: berth and AC seat, Snigdha, or a plain seat. */
const classKind = (c: SeatClassCode) => (c === 'SNIGDHA' ? 2 : c === 'AC_B' || c === 'AC_S' || c === 'F_BERTH' ? 1 : 3);

type Sort = 'departure' | 'duration' | 'daytime' | 'favourite';
const TRAINS_SHOWN = 5;

export interface TrainStepProps {
  trains: TrainOnRoute[];
  /** Empty: any train in the time range. */
  train: string;
  best: string;
  slot: string;
  hub: string | null;
  backups: [string, string];
  book: SeatBook;
  onPick: (train: string, cls?: SeatClassCode) => void;
  onSlot: (slot: string) => void;
  onHub: (hub: string | null) => void;
  onBackup: (index: 0 | 1, value: string) => void;
  onCounts: (book: SeatBook) => void;
}

export function TrainStep(props: TrainStepProps) {
  const { trains, train: chosen, best, slot, hub, backups, book, onPick, onSlot, onHub, onBackup, onCounts } = props;
  const { lang, T, trip } = useUi();
  const favourites = useFavourites();
  const [sort, setSort] = useState<Sort>('departure');
  const [all, setAll] = useState(false);

  const listed = trains
    .filter((t) => inSlot(t.leg.departure, slot))
    .filter((t) => (sort !== 'daytime' || !t.leg.overnight) && (sort !== 'favourite' || favourites.includes(t.train.number)));
  if (sort === 'duration') listed.sort((a, b) => a.leg.minutes - b.leg.minutes);
  listed.sort((a, b) => Number(a.left) - Number(b.left));
  // The suggested train stays on top, so it and its ways are seen without scrolling
  listed.sort((a, b) => Number(b.train.number === best) - Number(a.train.number === best));
  const at = listed.findIndex((t) => t.train.number === chosen);
  const shown = all ? listed : listed.filter((_, i) => i < TRAINS_SHOWN || i === at);

  const backupOptions: Option[] = [
    { value: '', label: T('নেই', 'None') },
    ...trains.filter((t) => !t.left).flatMap((t) => t.train.classes.map((c) => ({ value: `${t.train.number} ${c}`, label: `${t.train.number} ${trainName(t.train, lang)}, ${className(c, lang)}` }))),
  ];

  return (
    <>
      <section className="card opts">
        <div className="slots4" style={{ '--i': SLOTS.findIndex((s) => s.id === slot) } as React.CSSProperties} role="group" aria-label={T('ছাড়ার সময়', 'Departure time')}>
          {SLOTS.map((s) => (
            <button key={s.id} type="button" className={slot === s.id ? 'on' : ''} aria-pressed={slot === s.id} onClick={() => onSlot(slot === s.id ? '' : s.id)}>
              {T(s.bn, s.en)}
            </button>
          ))}
        </div>
        <div className="opts-2">
          <Sel label={T('না পেলে, 2য় পছন্দ', 'If full, 2nd choice')} value={backups[0]} options={backupOptions} onChange={(v) => onBackup(0, v)} />
          <Sel label={T('3য় পছন্দ', '3rd choice')} value={backups[1]} options={backupOptions} onChange={(v) => onBackup(1, v)} />
        </div>
      </section>

      <div className="row sb wr">
        <h2>
          {T(`${listed.length}টি ট্রেন`, `${listed.length} trains`)} <span className="mu sm">{T('~ মানে আনুমানিক ভাড়া', '~ means an estimated fare')}</span>
        </h2>
        <div className="chips" role="group" aria-label={T('ট্রেন সাজান', 'Sort trains')}>
          {(
            [
              ['departure', T('আগে ছাড়ে', 'Earliest')],
              ['duration', T('কম সময় লাগে', 'Fastest')],
              ['daytime', T('দিনে দিনে', 'Daytime')],
              ['favourite', T('পছন্দের', 'Favourites')],
            ] as const
          ).map(([key, text]) => (
            <button key={key} type="button" className={sort === key ? 'chip on' : 'chip'} aria-pressed={sort === key} onClick={() => setSort(key)}>
              {text}
            </button>
          ))}
        </div>
      </div>

      <div className="trs">
        {listed.length > 1 && (
          <button type="button" className={chosen === '' ? 'btr any on' : 'btr any'} aria-pressed={chosen === ''} onClick={() => onPick('')}>
            <i className="rd" />
            <span className="gr">
              <b>{T('যে ট্রেনে আগে সিট মেলে', 'Whichever train has seats first')}</b>
              <span className="mu sm">
                {slot ? T('বাছা সময়ের যেকোনো ট্রেন', 'Any train in the chosen time') : T('উপরে একটা সময় বাছলে শুধু সেই সময়ের ট্রেন', 'Choose a time above to limit it')}
              </span>
            </span>
          </button>
        )}
        {shown.map((t, i) => (
          <TrainRow key={t.train.number} order={i} item={t} on={t.train.number === chosen} best={t.train.number === best} onPick={onPick}>
            <Ways train={t.train} cls={trip.cls} hub={hub} book={book} onHub={onHub} onCounts={onCounts} />
          </TrainRow>
        ))}
        {listed.length === 0 && (
          <div className="btr">
            <p className="mu">
              {trains.length === 0
                ? T('এই দুই স্টেশনের মধ্যে সরাসরি ট্রেন নেই। কাছের বড় জংশন দিয়ে দেখুন।', 'No direct train between these stations. Try a nearby junction.')
                : T('এই বাছাইয়ে কোনো ট্রেন নেই। সময় বা সাজানো বদলে দেখুন।', 'No train matches. Change the time or the order.')}
            </p>
          </div>
        )}
      </div>
      {listed.length > shown.length && (
        <button type="button" className="b2 wide" onClick={() => setAll(true)}>
          {T(`আরও ${listed.length - shown.length}টি ট্রেন`, `${listed.length - shown.length} more trains`)}
        </button>
      )}
    </>
  );
}

function TrainRow({
  item: { train, leg, runs, left },
  order,
  on,
  best,
  onPick,
  children,
}: {
  item: TrainOnRoute;
  /** Place in the list, so the rows come in one after the other. */
  order: number;
  on: boolean;
  best: boolean;
  onPick: TrainStepProps['onPick'];
  children: React.ReactNode;
}) {
  const { lang, T, trip, go } = useUi();
  const [stops, setStops] = useState(false);
  const origin = resolveOriginDateForBoarding(train, trip.from, trip.date);
  return (
    <article className={on ? 'btr on' : 'btr'} style={{ '--o': order } as React.CSSProperties}>
      <div className="btr-m">
        <button type="button" className="btr-n" aria-pressed={on} onClick={() => onPick(train.number)}>
          <i className="rd" />
          <span className="gr">
            <b>{trainName(train, lang)}</b>
            <span className="mu sm">
              {train.number} ·{' '}
              {left ? (
                <span className="err">{T('আজ ছেড়ে গেছে', 'Left today')}</span>
              ) : !runs ? (
                <span className="err">{T('এই দিন বন্ধ', 'Off this day')}</span>
              ) : best ? (
                <span className="good">{T('সবচেয়ে কম সময়', 'Fastest')}</span>
              ) : train.offDay === null ? (
                T('প্রতিদিন', 'Daily')
              ) : (
                T(`বন্ধ ${weekday(train.offDay, 'bn')}`, `Off ${weekday(train.offDay, 'en')}`)
              )}
            </span>
          </span>
        </button>
        <div className="btr-t">
          <b>
            <Clock time={leg.departure} />
          </b>
          <span className="btr-l">
            <span>{formatDuration(leg.minutes, T)}</span>
          </span>
          <b>
            <Clock time={leg.arrival} />
          </b>
        </div>
        <Star number={train.number} />
      </div>
      <div className="btr-f">
        {train.classes.map((c) => (
          <button key={c} type="button" data-k={classKind(c)} className={on && c === trip.cls ? 'on' : ''} aria-pressed={on && c === trip.cls} disabled={!runs} onClick={() => onPick(train.number, c)}>
            <span>{className(c, lang)}</span> <b>{formatFare(quoteFare(train, trip.from, trip.to, c))}</b>
          </button>
        ))}
      </div>
      {on && (
        <>
          <div className="grow-in">
            <div>{children}</div>
          </div>
          <div className="btr-x">
            <button type="button" className="b3" aria-expanded={stops} onClick={() => setStops(!stops)}>
              <Icon name="pin" size={17} /> {T('সব স্টেশন', 'All stops')}
            </button>
            <button type="button" className="b3" onClick={() => go('board', { train: train.number, coach: pickCoach(train, '', trip.cls) })}>
              <Icon name="coach" size={17} /> {T('বগি কোথায় থামে', 'Coach position')}
            </button>
            <a className="b3" href={buildOfficial16318SmsUri(train.number)}>
              <Icon name="message" size={17} /> 16318 SMS
            </a>
            <a className="b3" href={BD_TRAIN_TRACKING_PLAY_URL} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={17} /> BD Train Tracking
            </a>
          </div>
          {stops && (
            <ol className="stops st2">
              {train.stops.map((s) => (
                <li key={s.stationId} className={s.seq >= leg.from.seq && s.seq <= leg.to.seq ? 'on' : 'off'}>
                  <span className="num">{formatClock(s.departure ?? s.arrival)}</span>
                  <i />
                  <span>{stationName(s.stationId, lang)}</span>
                </li>
              ))}
            </ol>
          )}
          {origin.boardingDayOffset > 0 && (
            <p className="mu sm">{T(`মূল ট্রেন ${formatDate(origin.originDateIso)} তারিখে ছাড়ে।`, `The train leaves its first station on ${formatDate(origin.originDateIso)}.`)}</p>
          )}
        </>
      )}
    </article>
  );
}
