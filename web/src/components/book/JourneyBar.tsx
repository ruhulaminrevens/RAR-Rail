import { useEffect, useState } from 'react';
import type { BookingRuleMode } from '../../../../shared/booking-window';
import { MAX_GROUP_SEATS } from '../../../../shared/planner';
import { formatDate, stationName, stationOptions } from '../../lib/format';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';
import { Pick } from '../Pick';
import { Scenery } from './Scenery';

/** The journey, entered once and shown above every step, in front of the train that carries it. It folds after the first step. */
export function JourneyBar({ folded, speed }: { folded: boolean; speed: number }) {
  const { lang, T, trip, setTrip } = useUi();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [folded]);
  const people = T(`${trip.seats} জন`, `${trip.seats} ${trip.seats === 1 ? 'person' : 'people'}`);

  return (
    <section className={folded && !open ? 'jb folded' : 'jb'} aria-label={T('যাত্রা', 'Journey')}>
      <div className="jb-sky">
        <Scenery speed={speed} station={stationName(trip.to, lang)} />
        <div className="jb-h">
          <h1>
            <span key={trip.from}>{stationName(trip.from, lang)}</span>
            <Icon name="chevron" size={26} />
            <span key={trip.to}>{stationName(trip.to, lang)}</span>
          </h1>
          <p>
            {formatDate(trip.date, lang)} · {people}
          </p>
        </div>
        {folded && (
          <button type="button" className="jb-e" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon name={open ? 'check' : 'edit'} size={18} /> {open ? T('হয়েছে', 'Done') : T('বদলান', 'Change')}
          </button>
        )}
      </div>
      <div className="jb-in">
        <div className="jb-route">
          <Pick
            kind="station"
            label={T('কোথা থেকে', 'From')}
            placeholder={T('স্টেশন বাছুন', 'Choose a station')}
            value={trip.from}
            options={stationOptions(lang)}
            onChange={(from) => setTrip({ from })}
          />
          <button
            type="button"
            className="jb-swap"
            onClick={() => setTrip({ from: trip.to, to: trip.from })}
            aria-label={T('স্টেশন অদলবদল', 'Swap stations')}
          >
            <Icon name="swap" size={18} />
          </button>
          <Pick
            kind="station"
            label={T('কোথায় যাবেন', 'To')}
            placeholder={T('স্টেশন বাছুন', 'Choose a station')}
            value={trip.to}
            options={stationOptions(lang)}
            onChange={(to) => setTrip({ to })}
          />
        </div>
        <label className="f">
          <span>{T('তারিখ', 'Date')}</span>
          <input id="book-date" type="date" required value={trip.date} onChange={(e) => e.target.value && setTrip({ date: e.target.value })} />
        </label>
        <People value={trip.seats} onChange={(seats) => setTrip({ seats })} />
        <label className="f">
          <span>{T('টিকিট খোলার নিয়ম', 'Opening rule')}</span>
          <select id="book-rule" value={trip.rule} onChange={(e) => setTrip({ rule: e.target.value as BookingRuleMode })}>
            <option value="auto_jan2027_7day">{T('Auto', 'Auto')}</option>
            <option value="force_7day">{T('7 দিন আগে, 8 AM', '7 days, 8 AM')}</option>
            <option value="eid_shift">{T('ঈদ: পশ্চিম 8 AM, পূর্ব 2 PM', 'Eid: West 8 AM, East 2 PM')}</option>
            <option value="force_10day">{T('পুরোনো 10 দিন', 'Old 10 days')}</option>
          </select>
        </label>
      </div>
    </section>
  );
}

/** Any number of people: step by one or type it. */
function People({ value, onChange }: { value: number; onChange: (people: number) => void }) {
  const { T } = useUi();
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.max(1, Math.min(MAX_GROUP_SEATS, n));
  const step = (by: number) => {
    setDraft(null);
    onChange(clamp(value + by));
  };
  return (
    <div className="f">
      <span id="book-people-l">{T('কতজন', 'People')}</span>
      <div className="jb-n">
        <button type="button" onClick={() => step(-1)} disabled={value <= 1} aria-label={T('একজন কম', 'One fewer')}>
          <Icon name="minus" size={18} />
        </button>
        <input
          id="book-people"
          aria-labelledby="book-people-l"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_GROUP_SEATS}
          value={draft ?? value}
          onChange={(e) => {
            setDraft(e.target.value);
            const typed = Math.floor(Number(e.target.value));
            if (typed >= 1) onChange(clamp(typed));
          }}
          onBlur={() => setDraft(null)}
        />
        <button type="button" onClick={() => step(1)} disabled={value >= MAX_GROUP_SEATS} aria-label={T('একজন বেশি', 'One more')}>
          <Icon name="plus" size={18} />
        </button>
      </div>
    </div>
  );
}
