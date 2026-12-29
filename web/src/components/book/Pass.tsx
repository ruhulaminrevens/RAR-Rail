import { useEffect, useState, type ReactNode } from 'react';
import { calculateBookingWindow, formatCountdownParts, getDhakaTodayIso } from '../../../../shared/booking-window';
import { formatClock } from '../../../../shared/clock';
import type { RailwayZone, SeatClassCode } from '../../../../shared/types';
import type { TrainOnRoute } from '../../lib/booking';
import { className, formatDate, ruleName, stationName, trainName } from '../../lib/format';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';
import { Roll } from '../Roll';

interface Props {
  item: TrainOnRoute | undefined;
  zone: RailwayZone;
  cls: SeatClassCode;
  hub: string | null;
  shares: number[];
  /** Fare for everybody, already written out. */
  total: string;
  /** The seats are bought, so the wait is for the journey and no longer for the sale. */
  bought: boolean;
  watched: boolean;
  onWatch: () => void;
  children: ReactNode;
}

/** The ticket that fills in as choices are made. It stays in view and holds the one next action. */
export function Pass({ item, zone, cls, hub, shares, total, bought, watched, onWatch, children }: Props) {
  const { lang, T, trip, go } = useUi();
  const via = hub ? item?.train.stops.find((s) => s.stationId === hub) : undefined;
  // Once the sale is open there is nothing left to be reminded of
  const canWatch = watched || calculateBookingWindow(trip.date, zone, new Date(), trip.rule).msUntilOpen > 0;
  return (
    <aside id="book-pass" className="pas" aria-label={T('আপনার বুকিং', 'Your booking')}>
      <div className="pas-t">
        {bought ? (
          <DaysLeft />
        ) : (
          <>
            <Countdown zone={zone} />
            {trip.rule !== 'auto_jan2027_7day' && (
              <button type="button" className="b2 ho" onClick={() => go('settings', { spot: 'set-rule' })}>
                <Icon name="info" size={18} /> {ruleName(trip.rule, T)}
              </button>
            )}
            {canWatch && (
              <button type="button" className="b2 ho" aria-pressed={watched} onClick={onWatch}>
                <Icon name={watched ? 'check' : 'bell'} size={18} /> {watched ? T('খোলার 15 ও 5 মিনিট আগে জানাবে', 'Reminds you 15 and 5 min before') : T('খোলার আগে জানান', 'Remind me before')}
              </button>
            )}
          </>
        )}
      </div>
      <div className="pas-b">
        <ol className={via ? 'pas-r via' : 'pas-r'}>
          <li>
            <b>{stationName(trip.from, lang)}</b>
            <span>{item ? formatClock(item.leg.departure) : ''}</span>
          </li>
          {via && (
            <li>
              <b>{stationName(via.stationId, lang)}</b>
              <span>{formatClock(via.arrival ?? via.departure)}</span>
            </li>
          )}
          <li>
            <b>{stationName(trip.to, lang)}</b>
            <span>{item ? formatClock(item.leg.arrival) : ''}</span>
          </li>
        </ol>
        <dl>
          <div>
            <dt>{T('তারিখ', 'Date')}</dt>
            <dd>{formatDate(trip.date, lang)}</dd>
          </div>
          <div>
            <dt>{T('ট্রেন', 'Train')}</dt>
            <dd>{item ? `${trainName(item.train, lang)} ${item.train.number}` : T('যেকোনো', 'Any')}</dd>
          </div>
          <div>
            <dt>Class</dt>
            <dd>{className(cls, lang)}</dd>
          </div>
          <div>
            <dt>{T('ID ভাগ', 'IDs')}</dt>
            <dd>
              {shares.length > 5 ? `${shares.length}` : shares.join(' + ')} <span className="mu">{T(`= ${trip.seats} জন`, `= ${trip.seats} people`)}</span>
            </dd>
          </div>
        </dl>
      </div>
      <div className="pas-f">
        <div className="row sb">
          <span className="mu">{T('সবার ভাড়া', 'Fare for all')}</span>
          <b className="pas-m">
            <Roll text={total} />
          </b>
        </div>
        {children}
      </div>
    </aside>
  );
}

function DaysLeft() {
  const { T, trip } = useUi();
  const days = Math.round((Date.parse(trip.date) - Date.parse(getDhakaTodayIso())) / 86_400_000);
  if (days < 0) return <p className="cd-t">{T('এই তারিখ পেরিয়ে গেছে', 'This date has passed')}</p>;
  return (
    <div>
      <p className="mu sm">{T('যাত্রা', 'Journey')}</p>
      <p className="cd-t">{days === 0 ? T('আজ', 'Today') : T(`${days} দিন পর`, days === 1 ? 'Tomorrow' : `In ${days} days`)}</p>
    </div>
  );
}

function Countdown({ zone }: { zone: RailwayZone }) {
  const { T, trip } = useUi();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const opening = calculateBookingWindow(trip.date, zone, now, trip.rule);
  const left = formatCountdownParts(opening.msUntilOpen);
  if (opening.isPastJourney) return <p className="cd-t">{T('এই তারিখ পেরিয়ে গেছে', 'This date has passed')}</p>;
  if (opening.isOpenNow)
    return (
      <div>
        <p className="cd-t">{T('টিকিট এখন খোলা', 'Tickets are open now')}</p>
        <p className="mu sm">{T(`${opening.opensAtDhakaLabel} থেকে`, `Since ${opening.opensAtDhakaLabel}`)}</p>
      </div>
    );
  return (
    <div>
      <p className="mu sm">{T('টিকিট খুলতে বাকি', 'Tickets open in')}</p>
      <p className="cd num" role="timer">
        {left.days > 0 && (
          <>
            <Roll text={String(left.days)} />
            <small>{T('দিন', 'd')}</small>
          </>
        )}
        <Roll text={`${left.hours}:${left.minutes}:`} />
        <em>
          <Roll text={left.seconds} />
        </em>
      </p>
      <p className="sm">{opening.opensAtDhakaLabel}</p>
    </div>
  );
}
