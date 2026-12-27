import { useMemo, useState, type FormEvent } from 'react';
import { getDhakaTodayIso } from '../../../shared/booking-window';
import { STATION_BY_ID, STATIONS, TRAIN_BY_NUMBER, TRAINS } from '../../../shared/br-data';
import type { LocalVaultTicket, SeatClassCode } from '../../../shared/types';
import type { Lang } from '../i18n';
import { loadVaultTickets, saveVaultTickets } from '../lib/storage';

export function TicketVaultPage({ lang }: { lang: Lang }) {
  const [tickets, setTickets] = useState<LocalVaultTicket[]>(() => loadVaultTickets());
  const [trainNumber, setTrainNumber] = useState('753');
  const [fromId, setFromId] = useState('dhaka');
  const [toId, setToId] = useState('rajshahi');
  const [journeyDate, setJourneyDate] = useState(() => getDhakaTodayIso());
  const [classCode, setClassCode] = useState<SeatClassCode>('SNIGDHA');
  const [coach, setCoach] = useState('CHA');
  const [seats, setSeats] = useState('12, 13, 14, 15');
  const [pnr, setPnr] = useState('');
  const [fareBdt, setFareBdt] = useState(2140);
  const [passengerCount, setPassengerCount] = useState(4);
  const [wakeUpMinutesBefore, setWakeUpMinutesBefore] = useState(15);

  const totalSpend = useMemo(() => tickets.reduce((sum, tk) => sum + tk.fareBdt, 0), [tickets]);
  const totalPassengers = useMemo(() => tickets.reduce((sum, tk) => sum + tk.passengerCount, 0), [tickets]);

  function handleAddTicket(e: FormEvent) {
    e.preventDefault();
    const tr = TRAIN_BY_NUMBER[trainNumber];
    const fromStop = tr?.stops.find((s) => s.stationId === fromId);
    const item: LocalVaultTicket = {
      id: crypto.randomUUID(),
      trainNumber,
      trainName: tr ? (lang === 'bn' ? tr.nameBn : tr.nameEn) : trainNumber,
      fromStationId: fromId,
      toStationId: toId,
      journeyDate,
      departureTime: fromStop?.departure ?? fromStop?.arrival ?? '08:00',
      classCode,
      coach: coach.trim().toUpperCase() || 'CHA',
      seats: seats.trim() || '—',
      pnr: pnr.trim().toUpperCase() || 'LOCAL',
      fareBdt: Math.max(0, Number(fareBdt)),
      passengerCount: Math.max(1, Number(passengerCount)),
      wakeUpMinutesBefore: Math.max(5, Number(wakeUpMinutesBefore)),
      notes: '',
      createdAt: new Date().toISOString(),
    };
    const next = [item, ...tickets];
    setTickets(next);
    saveVaultTickets(next);
    setPnr('');
  }

  function handleDelete(id: string) {
    const next = tickets.filter((tk) => tk.id !== id);
    setTickets(next);
    saveVaultTickets(next);
  }

  function handleShareWhatsApp(tk: LocalVaultTicket) {
    const fromName = STATION_BY_ID[tk.fromStationId]?.nameBn ?? tk.fromStationId;
    const toName = STATION_BY_ID[tk.toStationId]?.nameBn ?? tk.toStationId;
    const text = `🚆 ${tk.trainName} (${tk.trainNumber})\n📍 ${fromName} → ${toName}\n📅 ${tk.journeyDate} · ${tk.departureTime}\n🚃 Coach: ${tk.coach} · Seats: ${tk.seats}\n💳 Fare: ৳${tk.fareBdt} (${tk.passengerCount} pax)`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <>
      <section className="card">
        <div className="card-header">
          <div>
            <h1 className="section-title">
              🎫 {lang === 'bn' ? 'অফলাইন ফ্যামিলি টিকিট ভল্ট (Zero Cloud PII)' : 'Offline Family Ticket Vault (Local Only)'}
            </h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'আপনার PNR, কোচ ও সিট নম্বর শুধু আপনার ফোনের/ব্রাউজারের লোকাল স্টোরেজে থাকে—সার্ভারে কখনো আপলোড হয় না। ট্রেনের ভেতর নেটওয়ার্ক ছাড়াও দেখতে পারবেন।'
                : 'Stored strictly on your device — PNR & personal tickets never touch the cloud. Accessible offline on the train.'}
            </p>
          </div>
          <a
            href="https://eticket.railway.gov.bd/purchase-history"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm"
          >
            ↗ {lang === 'bn' ? 'অফিশিয়াল Purchase History' : 'Official Purchase History'}
          </a>
        </div>

        <div className="grid-3" style={{ marginBottom: '16px' }}>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'সংরক্ষিত টিকিট' : 'Saved Tickets'}</div>
            <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 800 }}>{tickets.length}</div>
          </div>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'মোট ফ্যামিলি রেল খরচ' : 'Total Family Spend'}</div>
            <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand)' }}>
              ৳{totalSpend.toLocaleString()}
            </div>
          </div>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'মোট যাত্রী ট্রিপ' : 'Total Passenger Trips'}</div>
            <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 800 }}>{totalPassengers}</div>
          </div>
        </div>

        <form onSubmit={handleAddTicket} className="grid-3">
          <div className="field">
            <label htmlFor="v-train">{lang === 'bn' ? 'ট্রেন' : 'Train'}</label>
            <select id="v-train" className="select" value={trainNumber} onChange={(e) => setTrainNumber(e.target.value)}>
              {TRAINS.map((tr) => (
                <option key={tr.number} value={tr.number}>
                  {tr.number} — {lang === 'bn' ? tr.nameBn : tr.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="v-from">{lang === 'bn' ? 'যাত্রা শুরু' : 'From'}</label>
            <select id="v-from" className="select" value={fromId} onChange={(e) => setFromId(e.target.value)}>
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="v-to">{lang === 'bn' ? 'গন্তব্য' : 'To'}</label>
            <select id="v-to" className="select" value={toId} onChange={(e) => setToId(e.target.value)}>
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="v-date">{lang === 'bn' ? 'তারিখ' : 'Date'}</label>
            <input id="v-date" type="date" className="input" value={journeyDate} onChange={(e) => setJourneyDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="v-class">{lang === 'bn' ? 'শ্রেণি' : 'Class'}</label>
            <select id="v-class" className="select" value={classCode} onChange={(e) => setClassCode(e.target.value as SeatClassCode)}>
              <option value="SNIGDHA">SNIGDHA</option>
              <option value="S_CHAIR">S_CHAIR</option>
              <option value="AC_S">AC_S</option>
              <option value="AC_B">AC_B</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="v-coach">{lang === 'bn' ? 'কোচ / বগি' : 'Coach'}</label>
            <input id="v-coach" className="input" value={coach} onChange={(e) => setCoach(e.target.value)} placeholder="CHA" />
          </div>
          <div className="field">
            <label htmlFor="v-seats">{lang === 'bn' ? 'সিট নম্বর' : 'Seat Numbers'}</label>
            <input id="v-seats" className="input" value={seats} onChange={(e) => setSeats(e.target.value)} placeholder="12, 13, 14, 15" />
          </div>
          <div className="field">
            <label htmlFor="v-pnr">PNR ({lang === 'bn' ? 'শুধু ফোনে থাকবে' : 'Local Only'})</label>
            <input id="v-pnr" className="input" value={pnr} onChange={(e) => setPnr(e.target.value)} placeholder="e.g. 67A9B2C1" />
          </div>
          <div className="field">
            <label htmlFor="v-fare">{lang === 'bn' ? 'মোট ভাড়া (৳)' : 'Total Fare (৳)'}</label>
            <input id="v-fare" type="number" className="input" value={fareBdt} onChange={(e) => setFareBdt(Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="v-pax">{lang === 'bn' ? 'যাত্রী সংখ্যা' : 'Passengers'}</label>
            <input id="v-pax" type="number" min={1} max={16} className="input" value={passengerCount} onChange={(e) => setPassengerCount(Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="v-alarm">{lang === 'bn' ? 'গন্তব্য অ্যালার্ম (মিনিট আগে)' : 'Destination Alarm (min before)'}</label>
            <input id="v-alarm" type="number" min={5} max={90} className="input" value={wakeUpMinutesBefore} onChange={(e) => setWakeUpMinutesBefore(Number(e.target.value))} />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              + {lang === 'bn' ? 'ভল্টে সেভ করুন' : 'Save Offline Pass'}
            </button>
          </div>
        </form>
      </section>

      {/* Saved Boarding Passes */}
      <section className="grid-2">
        {tickets.map((tk) => (
          <article key={tk.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div className="row-actions" style={{ justifyContent: 'space-between' }}>
              <strong>
                🚆 {tk.trainName} <span className="mono muted">({tk.trainNumber})</span>
              </strong>
              <span className="badge badge-brand">Offline Pass</span>
            </div>

            <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>
              {STATION_BY_ID[tk.fromStationId]?.nameBn} → {STATION_BY_ID[tk.toStationId]?.nameBn}
            </div>

            <div className="card-subtle mono" style={{ fontSize: '0.84rem' }}>
              <div>📅 {tk.journeyDate} · Dep {tk.departureTime}</div>
              <div>🚃 Coach {tk.coach} · Seats {tk.seats} · {tk.classCode}</div>
              <div>🧾 PNR: {tk.pnr} · ৳{tk.fareBdt} ({tk.passengerCount} pax)</div>
              <div>🔔 Wake-up: {tk.wakeUpMinutesBefore} min before destination</div>
            </div>

            <div className="row-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleShareWhatsApp(tk)}>
                📤 {lang === 'bn' ? 'ফ্যামিলিতে শেয়ার (WhatsApp)' : 'Share Summary (WhatsApp)'}
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(tk.id)}>
                🗑 {lang === 'bn' ? 'মুছুন' : 'Remove'}
              </button>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}
