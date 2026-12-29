import { TRAIN_BY_NUMBER } from '../../../../shared/br-data';
import { formatClock } from '../../../../shared/clock';
import { seatsGot } from '../../../../shared/family-launch';
import type { GroupBookingPlan, TripWatch } from '../../../../shared/types';
import { formatDate, shareOnWhatsApp, stationName, trainName, trainLabel } from '../../lib/format';
import { useFavourites } from '../../lib/trains';
import { useUi, type Trip } from '../../lib/ui';
import { Icon } from '../Icon';
import { Star } from '../Pick';

interface Props {
  plans: GroupBookingPlan[];
  watches: TripWatch[];
  onOpen: (trip: Partial<Trip>, train: string) => void;
  onDeletePlan: (id: string) => void;
  onDeleteWatch: (id: string) => void;
}

/** Bookings in progress, alerts and favourite trains. One tap brings any of them back into the flow. */
export function SavedTrips({ plans, watches, onOpen, onDeletePlan, onDeleteWatch }: Props) {
  const { lang, T, user } = useUi();
  const favourites = useFavourites();
  const way = (from: string, to: string) => `${stationName(from, lang)} → ${stationName(to, lang)}`;
  if (!plans.length && !watches.length && !favourites.length) return null;

  const share = (plan: GroupBookingPlan) =>
    shareOnWhatsApp(
      [
        plan.title,
        `${trainLabel(plan.trainNumber, lang)}, ${formatDate(plan.journeyDate, lang)}`,
        way(plan.fromStationId, plan.toStationId),
        ...plan.slots.map((s) => `${s.assigneeName}: ${s.seatCount} ${T('সিট', 'seats')}${s.bookedCoach ? `, ${s.bookedCoach} ${s.bookedSeats ?? ''}` : ''}`),
      ].join('\n'),
    );

  return (
    <div id="book-saved" className="saved">
      {(plans.length > 0 || watches.length > 0) && (
        <section className="card">
          <div className="row sb">
            <h2>{T('চলমান বুকিং ও এলার্ট', 'Bookings and alerts')}</h2>
            {user && <span className="mu sm">{T(`এলার্ট ${watches.length} / ${user.maxActiveWatches}`, `Alerts ${watches.length} / ${user.maxActiveWatches}`)}</span>}
          </div>
          <div>
            {plans.map((p) => {
              const got = p.slots.reduce((sum, s) => sum + seatsGot(s), 0);
              return (
                <div key={p.id} className="li fav">
                  <button type="button" className="gr" onClick={() => onOpen({ from: p.fromStationId, to: p.toStationId, date: p.journeyDate, cls: p.classCode, seats: p.totalSeats }, p.trainNumber)}>
                    <b>{p.title}</b>
                    <span className="mu sm">
                      {way(p.fromStationId, p.toStationId)} · {formatDate(p.journeyDate)} · {T(`${got}/${p.totalSeats} সিট`, `${got}/${p.totalSeats} seats`)}
                    </span>
                  </button>
                  <button type="button" className="ib" onClick={() => share(p)} aria-label={T('সবার ভাগ WhatsApp-এ', "Everyone's part on WhatsApp")}>
                    <Icon name="whatsapp" size={18} />
                  </button>
                  <button type="button" className="ib" onClick={() => onDeletePlan(p.id)} aria-label={T(`${p.title} মুছুন`, `Delete ${p.title}`)}>
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              );
            })}
            {watches.map((w) => (
              <div key={w.id} className="li fav">
                <button type="button" className="gr" onClick={() => onOpen({ from: w.fromStationId, to: w.toStationId, date: w.journeyDate, cls: w.classCode, seats: w.qty }, w.trainNumber)}>
                  <b>{trainLabel(w.trainNumber, lang)}</b>
                  <span className="mu sm">
                    {way(w.fromStationId, w.toStationId)} · {formatDate(w.journeyDate)} · {w.status === 'active' ? T('এলার্ট চালু', 'alert on') : T('এলার্ট গেছে', 'alert sent')}
                  </span>
                </button>
                <button type="button" className="ib" onClick={() => onDeleteWatch(w.id)} aria-label={T(`${w.trainNumber} এলার্ট মুছুন`, `Delete alert for ${w.trainNumber}`)}>
                  <Icon name="trash" size={18} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      {favourites.length > 0 && (
        <section className="card">
          <h2>{T('পছন্দের ট্রেন', 'Favourite trains')}</h2>
          <div>
            {favourites.map((number) => {
              const train = TRAIN_BY_NUMBER[number];
              const first = train.stops[0];
              const last = train.stops[train.stops.length - 1];
              return (
                <div key={number} className="li fav">
                  <button type="button" className="gr" onClick={() => onOpen({ from: first.stationId, to: last.stationId }, number)}>
                    <b>
                      {trainName(train, lang)} {number}
                    </b>
                    <span className="mu sm">
                      {way(first.stationId, last.stationId)} · {formatClock(first.departure)}
                    </span>
                  </button>
                  <Star number={number} />
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
