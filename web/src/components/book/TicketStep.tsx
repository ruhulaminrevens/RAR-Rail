import { useState, type ChangeEvent } from 'react';
import type { SeatClassCode, TrainDefinition } from '../../../../shared/types';
import { getLegTimes } from '../../../../shared/rail-facts';
import type { IdPlan } from '../../lib/booking';
import type { FamilyRun } from '../../lib/family-run';
import { api } from '../../lib/api';
import { stationName } from '../../lib/format';
import { loadVaultTickets, saveVaultTickets } from '../../lib/storage';
import { useUi } from '../../lib/ui';
import { Inp, Sel } from '../fields';
import { Icon } from '../Icon';

interface Draft {
  coach: string;
  seats: string;
  pnr: string;
  fare: string;
}

interface Props {
  plans: IdPlan[];
  names: string[];
  run: FamilyRun;
  train: TrainDefinition;
  cls: SeatClassCode;
  /** Station ids in travel order: two, or three when the journey is broken. */
  stops: string[];
  fare: number;
  onSaved: () => void;
}

/** One line for each ticket. Coach and seats are already there when the run held them. */
export function TicketStep({ plans, names, run, train, cls, stops, fare, onSaved }: Props) {
  const { lang, T, trip, online, say } = useUi();
  const parts = stops.slice(1).map((to, i) => [stops[i], to] as const);
  const [typed, setTyped] = useState<Record<string, Partial<Draft>>>({});
  const [alarm, setAlarm] = useState('20');
  const [reading, setReading] = useState(false);

  const rows = plans.flatMap((plan, i) =>
    parts.map(([from, to], k) => {
      const key = `${i}-${k}`;
      const held = run.ids[i];
      const draft: Draft = {
        coach: k === 0 ? held.coach : '',
        seats: k === 0 ? held.seats.join(', ') : '',
        pnr: '',
        fare: fare ? String(Math.round((fare * plan.seats) / parts.length)) : '',
        ...typed[key],
      };
      return { key, plan, from, to, draft, name: names[i] || `ID ${i + 1}` };
    }),
  );
  const ready = rows.filter((r) => r.draft.coach.trim() && r.draft.seats.trim());
  const edit = (key: string, patch: Partial<Draft>) => setTyped((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  async function readPdf(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!files.length) return;
    setReading(true);
    const { parseBrTicketPdfFile } = await import('../../lib/pdf-reader');
    let read = 0;
    for (const [i, file] of files.slice(0, rows.length).entries()) {
      try {
        const t = await parseBrTicketPdfFile(file);
        const row = rows.find((r) => r.from === t.fromStationId && r.to === t.toStationId && r.draft.seats === t.seats) ?? rows[i];
        edit(row.key, { coach: t.coach ?? '', seats: t.seats ?? '', pnr: t.pnr ?? '', ...(t.fareBdt !== null ? { fare: String(t.fareBdt) } : {}) });
        read++;
      } catch {
        // counted below
      }
    }
    setReading(false);
    say(
      read === files.length
        ? T(`${read}টি PDF পড়া হয়েছে। মিলিয়ে সেভ করুন।`, `${read} PDFs read. Check and save.`)
        : T(`${files.length - read}টি PDF পড়া যায়নি, হাতে লিখুন।`, `${files.length - read} PDFs could not be read. Type them in.`),
    );
  }

  async function save() {
    const tickets = ready.map(({ plan, from, to, draft, name }) => ({
      id: crypto.randomUUID(),
      trainNumber: train.number,
      trainName: train.nameBn,
      fromStationId: from,
      toStationId: to,
      journeyDate: trip.date,
      departureTime: getLegTimes(train, from, to)?.departure ?? '',
      classCode: cls,
      coach: draft.coach.trim().toUpperCase(),
      seats: draft.seats.trim(),
      pnr: draft.pnr.trim().toUpperCase(),
      fareBdt: Math.max(0, Number(draft.fare) || 0),
      passengerCount: plan.seats,
      wakeUpMinutesBefore: Number(alarm),
      notes: name,
      createdAt: new Date().toISOString(),
    }));
    saveVaultTickets([...tickets, ...loadVaultTickets()]);
    // One reminder for the family: on the last part, for the first ticket
    const last = tickets.filter((t) => t.toStationId === trip.to)[0];
    const alarmSet =
      online && last
        ? await api
            .createAlarm({ id: last.id, trainNumber: last.trainNumber, fromStationId: last.fromStationId, toStationId: last.toStationId, journeyDate: last.journeyDate, minutesBefore: last.wakeUpMinutesBefore })
            .then((r) => r.scheduled)
            .catch(() => false)
        : false;
    say(
      alarmSet
        ? T(`${tickets.length}টি টিকিট সেভ হয়েছে। নামার ${alarm} মিনিট আগে বার্তা যাবে।`, `${tickets.length} tickets saved. A message comes ${alarm} minutes before arrival.`)
        : T(`${tickets.length}টি টিকিট সেভ হয়েছে। এলার্ম বসেনি।`, `${tickets.length} tickets saved. No alarm was set.`),
    );
    onSaved();
  }

  return (
    <>
      <div className="row sb wr">
        <h2>{T('টিকিটগুলো মিলিয়ে সেভ করুন', 'Check the tickets and save')}</h2>
        <label className="b2 file">
          <Icon name="file" size={18} /> {reading ? T('পড়ছে', 'Reading') : T('e-Ticket PDF থেকে নিন', 'Fill from e-Ticket PDF')}
          <input id="ticket-pdf" type="file" accept="application/pdf" multiple disabled={reading} onChange={(e) => void readPdf(e)} />
        </label>
      </div>
      <div className="tks">
        {rows.map(({ key, plan, from, to, draft, name }) => (
          <section key={key} className="card tkc">
            <div className="row sb">
              <h3>{name}</h3>
              <span className="mu sm">
                {T(`${plan.seats} সিট`, `${plan.seats} seats`)}
                {parts.length > 1 && ` · ${stationName(from, lang)} → ${stationName(to, lang)}`}
              </span>
            </div>
            <div className="tkc-f">
              <Inp id={`t-coach-${key}`} label={T('বগি', 'Coach')} value={draft.coach} placeholder="GHA" maxLength={8} onChange={(coach) => edit(key, { coach })} />
              <Inp id={`t-seats-${key}`} label={T('সিট', 'Seats')} value={draft.seats} placeholder="26, 27" maxLength={60} onChange={(seats) => edit(key, { seats })} />
              <Inp id={`t-pnr-${key}`} label={T('PNR (শুধু এই ফোনে)', 'PNR (this device only)')} value={draft.pnr} autoComplete="off" onChange={(pnr) => edit(key, { pnr })} />
              <Inp id={`t-fare-${key}`} label={T('ভাড়া ৳', 'Fare ৳')} type="number" min={0} value={draft.fare} onChange={(f) => edit(key, { fare: f })} />
            </div>
          </section>
        ))}
      </div>
      <section className="card tk-save">
        <Sel
          label={T('নামার আগে জাগাবে', 'Wake us before arrival')}
          value={alarm}
          options={['10', '20', '30', '45', '60'].map((m) => ({ value: m, label: T(`${m} মিনিট আগে`, `${m} minutes before`) }))}
          onChange={setAlarm}
        />
        <button type="button" className="b1" disabled={!ready.length} onClick={() => void save()}>
          {ready.length ? T(`${ready.length}টি টিকিট সেভ করুন`, `Save ${ready.length} tickets`) : T('আগে বগি আর সিট লিখুন', 'Enter coach and seats first')}
        </button>
      </section>
    </>
  );
}
