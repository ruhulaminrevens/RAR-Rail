import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { getDhakaTodayIso } from '../../../shared/booking-window';
import { STATION_BY_ID, STATIONS, TRAIN_BY_NUMBER, TRAINS } from '../../../shared/br-data';
import type { LocalVaultTicket, SeatClassCode } from '../../../shared/types';
import { Icon } from '../components/Icon';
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

  const [pdfImporting, setPdfImporting] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  const totalSpend = useMemo(() => tickets.reduce((sum, tk) => sum + tk.fareBdt, 0), [tickets]);
  const totalPassengers = useMemo(() => tickets.reduce((sum, tk) => sum + tk.passengerCount, 0), [tickets]);

  async function handlePdfUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfImporting(true);
    setPdfFeedback(null);
    try {
      const { parseBrTicketPdfFile } = await import('../lib/pdf-reader');
      const parsed = await parseBrTicketPdfFile(file);
      if (parsed.trainNumber && TRAIN_BY_NUMBER[parsed.trainNumber]) {
        setTrainNumber(parsed.trainNumber);
      }
      if (parsed.fromStationId) setFromId(parsed.fromStationId);
      if (parsed.toStationId) setToId(parsed.toStationId);
      if (parsed.journeyDate) setJourneyDate(parsed.journeyDate);
      if (parsed.classCode) setClassCode(parsed.classCode);
      if (parsed.coach) setCoach(parsed.coach);
      if (parsed.seats) setSeats(parsed.seats);
      if (parsed.pnr) setPnr(parsed.pnr);
      if (parsed.fareBdt !== null) setFareBdt(parsed.fareBdt);
      setPassengerCount(parsed.passengerCount);

      const warnSuffix = parsed.warnings.length > 0 ? ` (${parsed.warnings[0]})` : '';
      setPdfFeedback(
        lang === 'bn'
          ? `PDF লোকালি পড়া হয়েছে (Confidence: ${parsed.confidence.toUpperCase()})! নিচের তথ্য মিলিয়ে "ভল্টে সেভ করুন" চাপুন।${warnSuffix}`
          : `PDF parsed 100% locally (Confidence: ${parsed.confidence.toUpperCase()})! Review the auto-filled form below and save.${warnSuffix}`,
      );
    } catch {
      setPdfFeedback(
        lang === 'bn'
          ? 'PDF পড়া যায়নি (পাসওয়ার্ড-সুরক্ষিত বা স্ক্যান ইমেজ হতে পারে)। তথ্যগুলো নিচে হাতে বসিয়ে সেভ করুন।'
          : 'Could not read PDF text (file may be password-protected or scanned image). You can enter details manually below.',
      );
    } finally {
      setPdfImporting(false);
      e.target.value = '';
    }
  }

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
    setPdfFeedback(null);
  }

  function handleDelete(id: string) {
    const next = tickets.filter((tk) => tk.id !== id);
    setTickets(next);
    saveVaultTickets(next);
  }

  function handleShareWhatsApp(tk: LocalVaultTicket) {
    const fromName = STATION_BY_ID[tk.fromStationId]?.nameBn ?? tk.fromStationId;
    const toName = STATION_BY_ID[tk.toStationId]?.nameBn ?? tk.toStationId;
    const text = `${tk.trainName} (${tk.trainNumber})\n${fromName} → ${toName}\n${tk.journeyDate} · ${tk.departureTime}\nCoach: ${tk.coach} · Seats: ${tk.seats}\nFare: ৳${tk.fareBdt} (${tk.passengerCount} pax)`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <>
      <section className="card">
        <div className="card-header">
          <div>
            <h1 className="section-title">
              {lang === 'bn' ? 'ফ্যামিলি টিকিট ভল্ট' : 'Family Ticket Vault'}
            </h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'অফিশিয়াল বাংলাদেশ রেলওয়ে e-Ticket PDF আপনার ফোনের ব্রাউজারেই parse হবে—কোনো PDF বা PNR কখনো সার্ভারে আপলোড হয় না।'
                : 'Official Bangladesh Railway e-Ticket PDFs are parsed 100% locally in your browser — zero PDF or PNR bytes touch the cloud.'}
            </p>
          </div>
          <a
            href="https://eticket.railway.gov.bd/purchase-history"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm"
          >
            <Icon name="external" size={16} /> {lang === 'bn' ? 'অফিশিয়াল Purchase History' : 'Official Purchase History'}
          </a>
        </div>

        {/* Client-Side BR PDF Ticket Importer */}
        <div className="card-subtle" style={{ marginBottom: '16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <strong>{lang === 'bn' ? 'e-Ticket PDF ইমপোর্ট করুন' : 'Import e-Ticket PDF'}</strong>
            <div className="muted">
              {lang === 'bn'
                ? 'ট্রেন, তারিখ, কোচ, সিট, PNR ও ভাড়া অটোমেটিক ফর্মে বসে যাবে।'
                : 'Auto-extracts Train, Date, Coach, Seats, PNR & Fare strictly on your device.'}
            </div>
          </div>
          <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
            {pdfImporting
              ? lang === 'bn'
                ? 'পড়া হচ্ছে...'
                : 'Parsing PDF...'
              : lang === 'bn'
                ? 'PDF বাছাই করুন'
                : 'Choose PDF'}
            <input
              type="file"
              accept="application/pdf,.pdf"
              style={{ display: 'none' }}
              disabled={pdfImporting}
              onChange={handlePdfUpload}
            />
          </label>
        </div>

        {pdfFeedback && (
          <div className="notice-banner notice-info" style={{ marginBottom: '14px' }} role="status">
            <Icon name="file" />
            <span>{pdfFeedback}</span>
          </div>
        )}

        <div className="stats">
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'সংরক্ষিত টিকিট' : 'Saved Tickets'}</div>
            <div className="stat-value">{tickets.length}</div>
          </div>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'মোট ফ্যামিলি রেল খরচ' : 'Total Family Spend'}</div>
            <div className="stat-value">
              ৳{totalSpend.toLocaleString()}
            </div>
          </div>
          <div className="card-subtle">
            <div className="muted">{lang === 'bn' ? 'মোট যাত্রী ট্রিপ' : 'Total Passenger Trips'}</div>
            <div className="stat-value">{totalPassengers}</div>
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
              <option value="F_BERTH">F_BERTH</option>
              <option value="F_SEAT">F_SEAT</option>
              <option value="SHOVAN">SHOVAN</option>
              <option value="SHULOV">SHULOV</option>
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
                <Icon name="train" size={16} /> {tk.trainName} <span className="mono muted">({tk.trainNumber})</span>
              </strong>
              <span className="badge badge-brand">Offline Pass</span>
            </div>

            <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>
              {STATION_BY_ID[tk.fromStationId]?.nameBn} → {STATION_BY_ID[tk.toStationId]?.nameBn}
            </div>

            <dl className="pass-details">
              <div>
                <dt>{lang === 'bn' ? 'তারিখ ও সময়' : 'Date & time'}</dt>
                <dd>
                  {tk.journeyDate}, {tk.departureTime}
                </dd>
              </div>
              <div>
                <dt>{lang === 'bn' ? 'কোচ ও সিট' : 'Coach & seats'}</dt>
                <dd>
                  {tk.coach} · {tk.seats} ({tk.classCode})
                </dd>
              </div>
              <div>
                <dt>PNR</dt>
                <dd>{tk.pnr}</dd>
              </div>
              <div>
                <dt>{lang === 'bn' ? 'ভাড়া' : 'Fare'}</dt>
                <dd>
                  ৳{tk.fareBdt} ({tk.passengerCount} {lang === 'bn' ? 'জন' : 'pax'})
                </dd>
              </div>
              <div>
                <dt>{lang === 'bn' ? 'অ্যালার্ম' : 'Alarm'}</dt>
                <dd>{lang === 'bn' ? `গন্তব্যের ${tk.wakeUpMinutesBefore} মিনিট আগে` : `${tk.wakeUpMinutesBefore} min before arrival`}</dd>
              </div>
            </dl>

            <div className="row-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleShareWhatsApp(tk)}>
                <Icon name="share" size={16} /> {lang === 'bn' ? 'WhatsApp-এ শেয়ার' : 'Share on WhatsApp'}
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(tk.id)}>
                <Icon name="trash" size={16} /> {lang === 'bn' ? 'মুছুন' : 'Remove'}
              </button>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}
