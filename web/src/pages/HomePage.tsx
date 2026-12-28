import { useEffect, useMemo, useState } from 'react';
import {
  addDaysToIsoDate,
  BD_TRAIN_TRACKING_PLAY_URL,
  buildOfficial16318SmsUri,
  buildOfficialPortalUrl,
  calculateBookingWindow,
  formatCountdownParts,
  getDhakaTodayIso,
  type BookingRuleMode,
} from '../../../shared/booking-window';
import {
  estimateIndicativeFare,
  findTrainsBetween,
  SEAT_CLASS_LABELS,
  STATION_BY_ID,
  STATIONS,
  TRAIN_BY_NUMBER,
} from '../../../shared/br-data';
import { resolveOriginDateForBoarding } from '../../../shared/planner';
import type { PublicUser, SeatClassCode, TripWatch } from '../../../shared/types';
import { RailAssistantBar } from '../components/RailAssistantBar';
import { COPY, type Lang } from '../i18n';
import { api, ApiError } from '../lib/api';

interface HomePageProps {
  lang: Lang;
  user: PublicUser | null;
  offlineMode: boolean;
  onJumpToSplit: (trainNumber: string, fromId: string, toId: string, date: string, classCode: SeatClassCode) => void;
  onJumpToCoach: (trainNumber: string) => void;
}

export function HomePage({ lang, user, offlineMode, onJumpToSplit, onJumpToCoach }: HomePageProps) {
  const t = COPY[lang];
  const [fromId, setFromId] = useState('dhaka');
  const [toId, setToId] = useState('santahar');
  const [journeyDate, setJourneyDate] = useState(() => addDaysToIsoDate(getDhakaTodayIso(), 7));
  const [classCode, setClassCode] = useState<SeatClassCode>('SNIGDHA');
  const [qty, setQty] = useState(4);
  const [ruleMode, setRuleMode] = useState<BookingRuleMode>('auto_jan2027_7day');
  const [now, setNow] = useState(() => new Date());

  const [watches, setWatches] = useState<TripWatch[]>([]);
  const [watchMsg, setWatchMsg] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!user || offlineMode) return;
    api
      .getWatches()
      .then((res) => setWatches(res.watches))
      .catch(() => {});
  }, [user, offlineMode]);

  const matchingTrains = useMemo(() => findTrainsBetween(fromId, toId), [fromId, toId]);
  const fromStation = STATION_BY_ID[fromId];
  const toStation = STATION_BY_ID[toId];
  const primaryZone = matchingTrains[0]?.zone ?? toStation?.zone ?? 'west';

  const bookingWindow = useMemo(
    () => calculateBookingWindow(journeyDate, primaryZone, now, ruleMode),
    [journeyDate, primaryZone, now, ruleMode],
  );
  const countdown = formatCountdownParts(bookingWindow.msUntilOpen);
  const portalUrl =
    fromStation && toStation ? buildOfficialPortalUrl(fromStation, toStation, journeyDate, classCode) : '#';

  async function handleSaveWatch(trainNumber: string) {
    setWatchMsg(null);
    if (!user || offlineMode) {
      setWatchMsg(
        lang === 'bn'
          ? 'ক্লাউড Telegram অ্যালার্ট সেভ করতে অ্যাডমিন-অনুমোদিত অ্যাকাউন্টে লগইন করুন।'
          : 'Sign in with an approved account to save 24/7 Cloud Telegram drop alerts.',
      );
      return;
    }
    try {
      const res = await api.createWatch({
        trainNumber,
        fromStationId: fromId,
        toStationId: toId,
        journeyDate,
        classCode,
        qty,
        notifyTelegram: true,
      });
      setWatches((prev) => [res.watch, ...prev]);
      setWatchMsg(
        lang === 'bn'
          ? '✅ ড্রপ স্নাইপার অ্যালার্ট সেভ হয়েছে (টিকিট খোলার ১৫ ও ৫ মিনিট আগে Telegram অ্যালার্ট যাবে)।'
          : '✅ Drop Sniper reminder saved (Telegram alerts at T-15m & T-5m before opening).',
      );
    } catch (err) {
      setWatchMsg(err instanceof ApiError ? err.message : 'Failed to save watch.');
    }
  }

  async function handleDeleteWatch(id: string) {
    try {
      await api.deleteWatch(id);
      setWatches((prev) => prev.filter((w) => w.id !== id));
    } catch {
      // ignore
    }
  }

  return (
    <>
      {/* 7-Day Ticket Drop Sniper Countdown Hero */}
      <section className="sniper-card" aria-label="Ticket Drop Sniper Countdown">
        <div className="row-actions" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
            🎯 {lang === 'bn' ? 'টিকিট ড্রপ স্নাইপার কাউন্টডাউন' : 'Ticket Drop Sniper Countdown'}
          </span>
          <span
            style={{
              background: 'rgba(255,255,255,0.18)',
              padding: '3px 10px',
              borderRadius: '999px',
              fontSize: '0.75rem',
              fontWeight: 600,
            }}
          >
            {lang === 'bn' ? bookingWindow.ruleLabelBn : bookingWindow.ruleLabelEn}
          </span>
        </div>

        <div className="sniper-timer">
          {bookingWindow.isPastJourney
            ? lang === 'bn'
              ? 'তারিখ অতিক্রান্ত'
              : 'Past Journey Date'
            : bookingWindow.isOpenNow
              ? lang === 'bn'
                ? '🟢 টিকিট এখন খোলা আছে!'
                : '🟢 BOOKING OPEN NOW!'
              : `${countdown.days > 0 ? `${countdown.days}d ` : ''}${countdown.hours}:${countdown.minutes}:${countdown.seconds}`}
        </div>

        <div className="sniper-meta">
          {lang === 'bn' ? 'টিকিট খোলার সময়:' : 'Opens at:'} <strong>{bookingWindow.opensAtDhakaLabel}</strong> ·{' '}
          {fromStation?.nameBn} → {toStation?.nameBn} ({qty}x {classCode})
        </div>

        <div className="row-actions" style={{ marginTop: '4px' }}>
          <a href={portalUrl} target="_blank" rel="noopener noreferrer" className="btn btn-white">
            ⚡ {t.openOfficialPortal}
          </a>
          {matchingTrains[0] && (
            <a href={buildOfficial16318SmsUri(matchingTrains[0].number)} className="btn" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}>
              📱 {t.sms16318} ({matchingTrains[0].number})
            </a>
          )}
          <a
            href={BD_TRAIN_TRACKING_PLAY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
            style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.25)' }}
          >
            📍 {t.bdTrainTrackingApp}
          </a>
        </div>
      </section>

      {/* Zero-Cost Bangla/EN Instant Rail Assistant */}
      <RailAssistantBar
        lang={lang}
        onJumpToSplit={(trNo, fId, tId) => onJumpToSplit(trNo, fId, tId, journeyDate, classCode)}
        onJumpToCoach={onJumpToCoach}
      />

      {/* Route Search Form */}
      <section className="card">
        <div className="card-header">
          <h2 className="section-title">
            🔍 {lang === 'bn' ? 'রুট ও ট্রেন খুঁজুন (অফলাইন টাইমটেবিল)' : 'Route & Train Search (Offline Timetable)'}
          </h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setFromId(toId);
              setToId(fromId);
            }}
          >
            ⇄ {lang === 'bn' ? 'স্টেশন অদলবদল' : 'Swap'}
          </button>
        </div>

        <div className="grid-3">
          <div className="field">
            <label htmlFor="from-station">{lang === 'bn' ? 'যাত্রা শুরু (From)' : 'From Station'}</label>
            <select
              id="from-station"
              className="select"
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
            >
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn} — {s.nameEn} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="to-station">{lang === 'bn' ? 'গন্তব্য (To)' : 'To Station'}</label>
            <select id="to-station" className="select" value={toId} onChange={(e) => setToId(e.target.value)}>
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn} — {s.nameEn} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="journey-date">{lang === 'bn' ? 'যাত্রার তারিখ' : 'Journey Date'}</label>
            <input
              id="journey-date"
              type="date"
              className="input"
              value={journeyDate}
              onChange={(e) => setJourneyDate(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="seat-class">{lang === 'bn' ? 'আসনের শ্রেণি' : 'Seat Class'}</label>
            <select
              id="seat-class"
              className="select"
              value={classCode}
              onChange={(e) => setClassCode(e.target.value as SeatClassCode)}
            >
              {(Object.keys(SEAT_CLASS_LABELS) as SeatClassCode[]).map((code) => (
                <option key={code} value={code}>
                  {code} — {lang === 'bn' ? SEAT_CLASS_LABELS[code].bn : SEAT_CLASS_LABELS[code].en}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="seat-qty">{lang === 'bn' ? 'যাত্রী সংখ্যা (১–৪)' : 'Seats per ID (1–4)'}</label>
            <select id="seat-qty" className="select" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} {lang === 'bn' ? 'জন' : n === 1 ? 'Seat' : 'Seats'}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="rule-mode">{lang === 'bn' ? 'বুকিং নিয়ম মোড' : 'Booking Rule Mode'}</label>
            <select
              id="rule-mode"
              className="select"
              value={ruleMode}
              onChange={(e) => setRuleMode(e.target.value as BookingRuleMode)}
            >
              <option value="auto_jan2027_7day">
                {lang === 'bn' ? 'অটো (১ জানু ২০২৭ থেকে ৭ দিন)' : 'Auto (7-Day from Jan 1, 2027)'}
              </option>
              <option value="force_7day">{lang === 'bn' ? '৭-দিনের নিয়ম (০৮:০০ AM)' : 'Force 7-Day (08:00 AM)'}</option>
              <option value="eid_shift">
                {lang === 'bn' ? 'ঈদ শিফট (পশ্চিম ৮AM / পূর্ব ২PM)' : 'Eid Shift (West 8AM / East 2PM)'}
              </option>
              <option value="force_10day">{lang === 'bn' ? 'পুরোনো ১০-দিনের নিয়ম' : 'Legacy 10-Day'}</option>
            </select>
          </div>
        </div>
      </section>

      {watchMsg && (
        <div className="notice-banner notice-info" role="status">
          <span>🔔</span>
          <span>{watchMsg}</span>
        </div>
      )}

      {/* Matching Trains List */}
      <section className="card">
        <div className="card-header">
          <h2 className="section-title">
            🚆 {lang === 'bn' ? 'পাওয়া ট্রেনসমূহ' : 'Matching Intercity Trains'} ({matchingTrains.length})
          </h2>
          <span className="muted">
            {lang === 'bn' ? 'ভাড়া আনুমানিক — অফিশিয়াল পোর্টালে মিলিয়ে নিন' : 'Indicative fare — verify on official portal'}
          </span>
        </div>

        {matchingTrains.length === 0 ? (
          <div className="card-subtle muted">
            {lang === 'bn'
              ? 'এই দুটি স্টেশনের মধ্যে সরাসরি আন্তঃনগর ট্রেন পাওয়া যায়নি। কাছাকাছি বড় জংশন বেছে চেষ্টা করুন।'
              : 'No direct intercity trains found in the offline dataset for this pair. Try a nearby junction station.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {matchingTrains.map((train) => {
              const fStop = train.stops.find((s) => s.stationId === fromId)!;
              const tStop = train.stops.find((s) => s.stationId === toId)!;
              const originInfo = resolveOriginDateForBoarding(train, fromId, journeyDate);
              const estFare = estimateIndicativeFare(train, fStop.seq, tStop.seq, classCode);

              return (
                <article key={train.number} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="row-actions" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <strong style={{ fontSize: '1rem' }}>
                        {lang === 'bn' ? train.nameBn : train.nameEn}{' '}
                        <span className="mono muted">({train.number})</span>
                      </strong>
                      <div className="muted">
                        {train.rakeType} · {train.zone === 'west' ? 'West Zone' : 'East Zone'}
                      </div>
                    </div>
                    <div className="row-actions">
                      {!originInfo.runsOnOriginDate && (
                        <span className="badge badge-danger">
                          {lang === 'bn' ? 'সাপ্তাহিক বন্ধ!' : 'Weekly Off-Day!'}
                        </span>
                      )}
                      {originInfo.boardingDayOffset > 0 && (
                        <span className="badge badge-warning">
                          🌙 {lang === 'bn' ? `ওভারনাইট (Origin: ${originInfo.originDateIso})` : `Overnight (Origin: ${originInfo.originDateIso})`}
                        </span>
                      )}
                      <span className="badge badge-brand">
                        ~৳{estFare} / {lang === 'bn' ? 'জন' : 'seat'}
                      </span>
                    </div>
                  </div>

                  <div className="row-actions" style={{ justifyContent: 'space-between', fontSize: '0.88rem' }}>
                    <div>
                      <span className="mono" style={{ fontWeight: 700 }}>{fStop.departure ?? fStop.arrival}</span>{' '}
                      {fromStation?.nameBn} →{' '}
                      <span className="mono" style={{ fontWeight: 700 }}>{tStop.arrival ?? tStop.departure}</span>{' '}
                      {toStation?.nameBn}
                    </div>
                    <div className="muted">
                      {lang === 'bn' ? 'প্রধান স্প্লিট হাব:' : 'Priority Hubs:'}{' '}
                      {train.priorityHubIds
                        .map((id) => STATION_BY_ID[id]?.nameBn ?? id)
                        .slice(0, 4)
                        .join(', ')}
                    </div>
                  </div>

                  <div className="row-actions">
                    <a href={portalUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                      ⚡ {lang === 'bn' ? 'পোর্টালে খুঁজুন' : 'Search Portal'}
                    </a>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onJumpToSplit(train.number, fromId, toId, journeyDate, classCode)}
                    >
                      🧭 {lang === 'bn' ? 'ব্রেক-জার্নি ম্যাট্রিক্স' : 'Split Matrix'}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => onJumpToCoach(train.number)}>
                      🚃 {lang === 'bn' ? 'বগি পজিশন' : 'Coach Position'}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => handleSaveWatch(train.number)}>
                      ⏰ {lang === 'bn' ? 'ড্রপ অ্যালার্ট সেভ' : 'Save Drop Alert'}
                    </button>
                    <a href={buildOfficial16318SmsUri(train.number)} className="btn btn-sm">
                      📱 16318 SMS
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Cloud Drop Sniper Watches */}
      {user && !offlineMode && (
        <section className="card">
          <div className="card-header">
            <h2 className="section-title">
              ⏰ {lang === 'bn' ? 'আমার সেভ করা ড্রপ অ্যালার্ট' : 'My Cloud Drop Alerts'} ({watches.length}/
              {user.maxActiveWatches})
            </h2>
            <span className="badge badge-info">
              {user.telegramChatId ? 'Telegram Linked' : 'Link Telegram in Settings'}
            </span>
          </div>

          {watches.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              {lang === 'bn'
                ? 'কোনো অ্যালার্ট সেভ করা নেই। উপরের যেকোনো ট্রেনে "ড্রপ অ্যালার্ট সেভ" চাপুন।'
                : 'No active watches yet. Click "Save Drop Alert" on any train above.'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {watches.map((w) => {
                const tr = TRAIN_BY_NUMBER[w.trainNumber];
                return (
                  <div
                    key={w.id}
                    className="card-subtle row-actions"
                    style={{ justifyContent: 'space-between' }}
                  >
                    <div>
                      <strong>
                        {tr ? (lang === 'bn' ? tr.nameBn : tr.nameEn) : w.trainNumber} ({w.trainNumber})
                      </strong>
                      <div className="muted">
                        {STATION_BY_ID[w.fromStationId]?.nameBn} → {STATION_BY_ID[w.toStationId]?.nameBn} ·{' '}
                        {w.journeyDate} · {w.qty}x {w.classCode}
                      </div>
                    </div>
                    <div className="row-actions">
                      <span className="badge badge-brand">{w.status}</span>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteWatch(w.id)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </>
  );
}
