import { useState, type ChangeEvent, type FormEvent } from 'react';
import { getDhakaTodayIso } from '../../../shared/booking-window';
import { TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { formatClock } from '../../../shared/clock';
import { getLegTimes } from '../../../shared/rail-facts';
import type { LocalVaultTicket, SeatClassCode, TrainDefinition } from '../../../shared/types';
import { Clock } from '../components/Clock';
import { Inp, Sel } from '../components/fields';
import { Icon } from '../components/Icon';
import { Pick } from '../components/Pick';
import { api } from '../lib/api';
import {
  classOptions,
  formatDate,
  formatDuration,
  shareOnWhatsApp,
  stationName,
  stopOptions,
  trainLabel,
  trainOptions,
} from '../lib/format';
import { loadVaultTickets, saveVaultTickets } from '../lib/storage';
import { useUi, type Jump } from '../lib/ui';

const PURCHASE_HISTORY_URL = 'https://eticket.railway.gov.bd/purchase-history';

const EMPTY_FORM = {
  trainNumber: '',
  coach: '',
  seats: '',
  pnr: '',
  fare: '',
  passengers: '1',
  alarm: '20',
};

export function TicketVaultPage({ jump }: { jump: Jump }) {
  const { lang, T, online, say, trip } = useUi();
  const [tickets, setTickets] = useState<LocalVaultTicket[]>(() => loadVaultTickets());
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    trainNumber: jump.train ?? '',
    fromId: jump.from ?? trip.from,
    toId: jump.to ?? trip.to,
    classCode: jump.cls ?? trip.cls,
    journeyDate: jump.date ?? getDhakaTodayIso(),
    coach: jump.coach ?? '',
    seats: jump.heldSeats ?? '',
    passengers: String(jump.seats ?? 1),
  }));
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }));
  const train: TrainDefinition | undefined = TRAIN_BY_NUMBER[form.trainNumber];

  function store(next: LocalVaultTicket[]) {
    setTickets(next);
    saveVaultTickets(next);
  }

  async function importPdf(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportNote(null);
    try {
      const { parseBrTicketPdfFile } = await import('../lib/pdf-reader');
      const parsed = await parseBrTicketPdfFile(file);
      set({
        ...(parsed.trainNumber && TRAIN_BY_NUMBER[parsed.trainNumber] ? { trainNumber: parsed.trainNumber } : {}),
        ...(parsed.fromStationId ? { fromId: parsed.fromStationId } : {}),
        ...(parsed.toStationId ? { toId: parsed.toStationId } : {}),
        ...(parsed.journeyDate ? { journeyDate: parsed.journeyDate } : {}),
        ...(parsed.classCode ? { classCode: parsed.classCode } : {}),
        ...(parsed.coach ? { coach: parsed.coach } : {}),
        ...(parsed.seats ? { seats: parsed.seats } : {}),
        ...(parsed.pnr ? { pnr: parsed.pnr } : {}),
        ...(parsed.fareBdt !== null ? { fare: String(parsed.fareBdt) } : {}),
        passengers: String(parsed.passengerCount),
      });
      const sure = parsed.confidence === 'high';
      setImportNote({
        ok: sure,
        text: sure
          ? T('PDF পড়া হয়েছে। নিচের তথ্য মিলিয়ে সেভ করুন।', 'PDF read. Check the details below and save.')
          : T('PDF-এর কিছু অংশ পড়া যায়নি। নিচের ঘরগুলো ভালো করে মিলিয়ে নিন।', 'Some parts could not be read. Check every field below.'),
      });
    } catch {
      setImportNote({
        ok: false,
        text: T(
          'PDF পড়া যায়নি (password দেওয়া বা ছবি হতে পারে)। তথ্যগুলো নিচে হাতে লিখুন।',
          'The PDF could not be read (it may be locked or a scan). Enter the details below by hand.',
        ),
      });
    } finally {
      setImporting(false);
      input.value = '';
    }
  }

  async function addTicket(e: FormEvent) {
    e.preventDefault();
    if (!train) {
      say(T('আগে ট্রেন বাছুন।', 'Choose the train first.'));
      return;
    }
    const leg = getLegTimes(train, form.fromId, form.toId);
    if (!leg) {
      say(T('এই ট্রেন এই দিকে চলে না। স্টেশন মিলিয়ে নিন।', 'This train does not run this way. Check the stations.'));
      return;
    }
    const ticket: LocalVaultTicket = {
      id: crypto.randomUUID(),
      trainNumber: form.trainNumber,
      trainName: train.nameBn,
      fromStationId: form.fromId,
      toStationId: form.toId,
      journeyDate: form.journeyDate,
      departureTime: leg.departure,
      classCode: form.classCode,
      coach: form.coach.trim().toUpperCase(),
      seats: form.seats.trim(),
      pnr: form.pnr.trim().toUpperCase(),
      fareBdt: Math.max(0, Number(form.fare) || 0),
      passengerCount: Math.max(1, Number(form.passengers) || 1),
      wakeUpMinutesBefore: Math.max(5, Math.min(90, Number(form.alarm) || 20)),
      notes: '',
      createdAt: new Date().toISOString(),
    };
    store([ticket, ...tickets]);
    set({ coach: '', seats: '', pnr: '', fare: '' });
    setImportNote(null);

    let alarmSet = false;
    if (online) {
      try {
        const res = await api.createAlarm({
          id: ticket.id,
          trainNumber: ticket.trainNumber,
          fromStationId: ticket.fromStationId,
          toStationId: ticket.toStationId,
          journeyDate: ticket.journeyDate,
          minutesBefore: ticket.wakeUpMinutesBefore,
        });
        alarmSet = res.scheduled;
      } catch {
        // the ticket is saved either way
      }
    }
    say(
      alarmSet
        ? T(
            `টিকিট সেভ হয়েছে। নামার ${ticket.wakeUpMinutesBefore} মিনিট আগে বার্তা যাবে।`,
            `Ticket saved. A message will come ${ticket.wakeUpMinutesBefore} minutes before arrival.`,
          )
        : T('টিকিট সেভ হয়েছে। এর জন্য কোনো এলার্ম বসেনি।', 'Ticket saved. No alarm was set for it.'),
    );
  }

  function deleteTicket(id: string) {
    store(tickets.filter((t) => t.id !== id));
    if (online) api.deleteAlarm(id).catch(() => {});
  }

  return (
    <>
      <div className="row sb wr">
        <div className="ph gr">
          <h1>{T('ফ্যামিলি টিকিট ভল্ট', 'Family ticket vault')}</h1>
          <p className="mu">
            {T(
              'টিকিট শুধু এই ফোনে থাকে। PDF, PNR, বগি বা সিট server-এ যায় না। এলার্মের জন্য শুধু ট্রেন, স্টেশন আর তারিখ যায়।',
              'Tickets stay on this phone. The PDF, PNR, coach and seats never leave it. An alarm sends only train, station and date.',
            )}
          </p>
        </div>
        <a className="b2" href={PURCHASE_HISTORY_URL} target="_blank" rel="noopener noreferrer">
          <Icon name="external" /> {T('অফিশিয়াল Purchase History', 'Official purchase history')}
        </a>
      </div>

      <div className="stat">
        <div>
          <b>{tickets.length}</b>
          <span>{T('সেভ করা টিকিট', 'Saved tickets')}</span>
        </div>
        <div>
          <b>৳{tickets.reduce((sum, t) => sum + t.fareBdt, 0).toLocaleString('en-US')}</b>
          <span>{T('মোট খরচ', 'Total spent')}</span>
        </div>
        <div>
          <b>{tickets.reduce((sum, t) => sum + t.passengerCount, 0)}</b>
          <span>{T('যাত্রী ট্রিপ', 'Passenger trips')}</span>
        </div>
      </div>

      <div className="cols c2">
        <div className="col">
          <section className="card">
            <div className="row">
              <span className="mark">
                <Icon name="file" />
              </span>
              <h2>{T('e-Ticket PDF ইমপোর্ট', 'Import an e-Ticket PDF')}</h2>
            </div>
            <p className="mu sm">
              {T(
                'ট্রেন, তারিখ, বগি, সিট, PNR ও ভাড়া নিজে বসে যাবে। না পড়া গেলে হাতে লিখুন।',
                'Train, date, coach, seats, PNR and fare are filled in for you. If not, type them.',
              )}
            </p>
            <label className="b1 file">
              <Icon name="download" /> {importing ? T('পড়া হচ্ছে', 'Reading') : T('PDF বাছাই করুন', 'Choose a PDF')}
              <input type="file" accept="application/pdf,.pdf" disabled={importing} onChange={importPdf} />
            </label>
            {importNote && (
              <div className={importNote.ok ? 'note g' : 'note a'} role="status">
                <Icon name={importNote.ok ? 'check' : 'alert'} />
                <div>{importNote.text}</div>
              </div>
            )}
          </section>

          <form className="card" onSubmit={addTicket}>
            <h2>{T('টিকিটের তথ্য', 'Ticket details')}</h2>
            {jump.heldSeats && (
              <div className="note g">
                <Icon name="check" />
                <div>
                  {T(
                    'Extension থেকে ধরা সিটের তথ্য এসেছে। Payment শেষ হলে PNR আর ভাড়া লিখে সেভ করুন। তার আগে টিকিট নিশ্চিত নয়।',
                    'The held seats came from the extension. After payment, add the PNR and fare and save. Until then it is not a ticket.',
                  )}
                </div>
              </div>
            )}
            <Pick
              kind="train"
              label={T('ট্রেন', 'Train')}
              placeholder={T('ট্রেন বাছুন', 'Choose a train')}
              value={form.trainNumber}
              options={trainOptions(lang, form.fromId, form.toId)}
              onChange={(trainNumber) => set({ trainNumber })}
            />
            <div className="g2">
              <Pick kind="station" label={T('যাত্রা শুরু', 'From')} placeholder={T('স্টেশন বাছুন', 'Choose a station')} value={form.fromId} options={stopOptions(train, lang, [form.fromId])} onChange={(fromId) => set({ fromId })} />
              <Pick kind="station" label={T('গন্তব্য', 'To')} placeholder={T('স্টেশন বাছুন', 'Choose a station')} value={form.toId} options={stopOptions(train, lang, [form.toId])} onChange={(toId) => set({ toId })} />
              <Inp className="wide" label={T('তারিখ', 'Date')} type="date" required value={form.journeyDate} onChange={(journeyDate) => set({ journeyDate })} />
              <Sel
                wide
                label={T('শ্রেণি', 'Class')}
                value={form.classCode}
                options={classOptions(lang)}
                onChange={(c) => set({ classCode: c as SeatClassCode })}
              />
              <Inp label={T('বগি', 'Coach')} required value={form.coach} placeholder="GHA" onChange={(coach) => set({ coach })} />
              <Inp label={T('সিট নম্বর', 'Seat numbers')} required value={form.seats} placeholder="51, 52" onChange={(seats) => set({ seats })} />
              <Inp label={T('PNR (শুধু ফোনে)', 'PNR (phone only)')} value={form.pnr} autoComplete="off" onChange={(pnr) => set({ pnr })} />
              <Inp label={T('মোট ভাড়া (৳)', 'Total fare (৳)')} type="number" min={0} value={form.fare} onChange={(fare) => set({ fare })} />
              <Inp
                label={T('যাত্রী', 'Passengers')}
                type="number"
                min={1}
                max={16}
                required
                value={form.passengers}
                onChange={(passengers) => set({ passengers })}
              />
              <Inp
                label={T('এলার্ম (মিনিট আগে)', 'Alarm (min before)')}
                type="number"
                min={5}
                max={90}
                required
                value={form.alarm}
                onChange={(alarm) => set({ alarm })}
              />
            </div>
            <button type="submit" className="b1">
              {T('ভল্টে সেভ করুন', 'Save to the vault')}
            </button>
          </form>
        </div>

        <div className="col">
          {tickets.length === 0 && (
            <div className="card">
              <p className="mu">{T('এখনো কোনো টিকিট সেভ করা নেই।', 'No tickets saved yet.')}</p>
            </div>
          )}
          {tickets.map((ticket) => (
            <TicketPass key={ticket.id} ticket={ticket} onDelete={() => deleteTicket(ticket.id)} />
          ))}
        </div>
      </div>
    </>
  );
}

function TicketPass({ ticket, onDelete }: { ticket: LocalVaultTicket; onDelete: () => void }) {
  const { lang, T, go } = useUi();
  const train = TRAIN_BY_NUMBER[ticket.trainNumber];
  const leg = train ? getLegTimes(train, ticket.fromStationId, ticket.toStationId) : null;
  const daysLeft = Math.round((Date.parse(ticket.journeyDate) - Date.parse(getDhakaTodayIso())) / 86_400_000);
  const from = stationName(ticket.fromStationId, lang);
  const to = stationName(ticket.toStationId, lang);

  function share() {
    // The PNR is left out on purpose.
    shareOnWhatsApp(
      [
        trainLabel(ticket.trainNumber, lang),
        `${from} → ${to}`,
        `${formatDate(ticket.journeyDate, lang)} · ${formatClock(ticket.departureTime)}`,
        `${T('বগি', 'Coach')}: ${ticket.coach} · ${T('সিট', 'Seats')}: ${ticket.seats} · ${ticket.classCode}`,
        `${T('ভাড়া', 'Fare')}: ৳${ticket.fareBdt} (${T(`${ticket.passengerCount} জন`, `${ticket.passengerCount} people`)})`,
      ].join('\n'),
    );
  }

  return (
    <article className="pass">
      <div className="pt">
        <div className="row tp">
          <span className="tno">{ticket.trainNumber}</span>
          <div className="gr">
            <h3>{train ? T(train.nameBn, train.nameEn) : ticket.trainName}</h3>
            <div className="mu sm">{formatDate(ticket.journeyDate, lang)}</div>
          </div>
          <span className={daysLeft >= 0 ? 'tag g' : 'tag'}>
            {daysLeft > 0
              ? T(`${daysLeft} দিন বাকি`, `In ${daysLeft} days`)
              : daysLeft === 0
                ? T('আজ', 'Today')
                : T('শেষ', 'Past')}
          </span>
        </div>
        <div className="tl">
          <div>
            <b>
              <Clock time={ticket.departureTime} />
            </b>
            <span className="mu sm">{from}</span>
          </div>
          <div className="ln">{leg && formatDuration(leg.minutes, T)}</div>
          <div style={{ textAlign: 'right' }}>
            <b>
              <Clock time={leg?.arrival} />
            </b>
            <span className="mu sm">{to}</span>
          </div>
        </div>
      </div>
      <div className="pb">
        <div className="kv">
          <div>
            <span>{T('বগি ও সিট', 'Coach and seats')}</span>
            <b>
              {ticket.coach} · {ticket.seats}
            </b>
          </div>
          <div>
            <span>{T('শ্রেণি', 'Class')}</span>
            <b>{ticket.classCode}</b>
          </div>
          <div>
            <span>PNR</span>
            <b>{ticket.pnr || '–'}</b>
          </div>
          <div>
            <span>{T('ভাড়া', 'Fare')}</span>
            <b>
              ৳{ticket.fareBdt} ({T(`${ticket.passengerCount} জন`, `${ticket.passengerCount} people`)})
            </b>
          </div>
          <div>
            <span>{T('এলার্ম', 'Alarm')}</span>
            <b>{T(`নামার ${ticket.wakeUpMinutesBefore} মিনিট আগে`, `${ticket.wakeUpMinutesBefore} min before arrival`)}</b>
          </div>
        </div>
        <div className="bt">
          <button type="button" className="b2" onClick={share}>
            <Icon name="whatsapp" /> {T('WhatsApp-এ শেয়ার', 'Share on WhatsApp')}
          </button>
          <button type="button" className="b2" onClick={() => go('board', { train: ticket.trainNumber, coach: ticket.coach })}>
            <Icon name="coach" /> {T('বগি কোথায়', 'Find the coach')}
          </button>
          <button type="button" className="b3 rdx" onClick={onDelete}>
            <Icon name="trash" /> {T('মুছুন', 'Delete')}
          </button>
        </div>
      </div>
    </article>
  );
}
