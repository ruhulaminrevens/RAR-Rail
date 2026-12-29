import { useEffect, useState } from 'react';
import { addDaysToIsoDate, getDhakaTodayIso } from '../../../../shared/booking-window';
import { MAX_GROUP_SEATS } from '../../../../shared/planner';
import type { SeatClassCode } from '../../../../shared/types';
import { classOptions, dayName, formatDate, stationName, stationOptions } from '../../lib/format';
import { useUi } from '../../lib/ui';
import { Sel } from '../fields';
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
            {formatDate(trip.date)}, {dayName(trip.date, lang)} · {people}
          </p>
        </div>
        {folded && (
          <button type="button" className="jb-e" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon name={open ? 'check' : 'edit'} size={18} /> {open ? T('হয়েছে', 'Done') : T('বদলান', 'Change')}
          </button>
        )}
      </div>
      <div className="jb-in">
        <Day value={trip.date} onChange={(date) => setTrip({ date })} />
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
        <People value={trip.seats} onChange={(seats) => setTrip({ seats })} />
        <Sel label="Class" value={trip.cls} options={classOptions(lang)} onChange={(cls) => setTrip({ cls: cls as SeatClassCode })} />
      </div>
    </section>
  );
}

/** The travel day: one day back, the calendar, one day on. */
function Day({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const { lang, T } = useUi();
  return (
    <div className="f jb-day">
      <span id="book-date-l">{T('তারিখ', 'Date')}</span>
      <div className="jb-d" role="group" aria-labelledby="book-date-l">
        <button type="button" onClick={() => onChange(addDaysToIsoDate(value, -1))} disabled={value <= getDhakaTodayIso()} aria-label={T('আগের দিন', 'Previous day')}>
          <Icon name="chevron" size={18} /> {T('আগের', 'Prev')}
        </button>
        <label>
          <Icon name="calendar" size={20} />
          <span>
            <b>{formatDate(value)}</b>
            <small>{value === getDhakaTodayIso() ? T(`আজ, ${dayName(value, 'bn')}`, `Today, ${dayName(value, 'en')}`) : dayName(value, lang)}</small>
          </span>
          <input
            id="book-date"
            type="date"
            required
            value={value}
            aria-labelledby="book-date-l"
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {
                // An older browser opens its calendar by itself
              }
            }}
            onChange={(e) => e.target.value && onChange(e.target.value)}
          />
        </label>
        <button type="button" onClick={() => onChange(addDaysToIsoDate(value, 1))} aria-label={T('পরের দিন', 'Next day')}>
          {T('পরের', 'Next')} <Icon name="chevron" size={18} />
        </button>
      </div>
    </div>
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
