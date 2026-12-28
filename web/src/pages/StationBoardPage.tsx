import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BD_TRAIN_TRACKING_PLAY_URL, buildOfficial16318SmsUri } from '../../../shared/booking-window';
import { STATION_BY_ID, STATIONS, TRAIN_BY_NUMBER, TRAINS } from '../../../shared/br-data';
import { getStationBoardEntries, locateCoachOnPlatform } from '../../../shared/station-board';
import type { FamilyCheckin, PublicUser } from '../../../shared/types';
import { Icon } from '../components/Icon';
import type { Lang } from '../i18n';
import { api } from '../lib/api';

interface StationBoardPageProps {
  lang: Lang;
  user: PublicUser | null;
  offlineMode: boolean;
  initialTrainNumber?: string;
}

export function StationBoardPage({ lang, user, offlineMode, initialTrainNumber = '705' }: StationBoardPageProps) {
  const [stationId, setStationId] = useState('dhaka');
  const [windowMinutes, setWindowMinutes] = useState(120);
  const [selectedTrainNo, setSelectedTrainNo] = useState(initialTrainNumber);
  const [selectedCoachCode, setSelectedCoachCode] = useState('CHA');

  // Private Family "I'm Inside Train" Live Check-in
  const [checkins, setCheckins] = useState<FamilyCheckin[]>([]);
  const [checkinStationId, setCheckinStationId] = useState('tangail');
  const [delayMinutes, setDelayMinutes] = useState(10);
  const [checkinNote, setCheckinNote] = useState('');
  const [checkinStatus, setCheckinStatus] = useState<string | null>(null);

  const selectedTrain = TRAIN_BY_NUMBER[selectedTrainNo] ?? TRAINS[0];

  const nowDhaka = useMemo(() => {
    const d = new Date(Date.now() + 6 * 60 * 60 * 1000);
    return {
      minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
      dow: d.getUTCDay(),
      hhmm: `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} BST`,
    };
  }, []);

  const boardEntries = useMemo(
    () => getStationBoardEntries(stationId, nowDhaka.minutes, nowDhaka.dow, windowMinutes),
    [stationId, nowDhaka, windowMinutes],
  );

  const coachLocation = useMemo(
    () => locateCoachOnPlatform(selectedTrain, selectedCoachCode),
    [selectedTrain, selectedCoachCode],
  );

  useEffect(() => {
    if (!user || offlineMode) return;
    api
      .getCheckins(selectedTrain.number)
      .then((res) => setCheckins(res.checkins))
      .catch(() => {});
  }, [user, offlineMode, selectedTrain.number]);

  async function handleSubmitCheckin(e: FormEvent) {
    e.preventDefault();
    setCheckinStatus(null);
    if (!user || offlineMode) {
      setCheckinStatus(
        lang === 'bn'
          ? 'ফ্যামিলি লাইভ চেক-ইন শেয়ার করতে অ্যাডমিন-অনুমোদিত অ্যাকাউন্টে লগইন করুন।'
          : 'Sign in with an approved account to share live family check-ins.',
      );
      return;
    }
    try {
      const res = await api.createCheckin({
        trainNumber: selectedTrain.number,
        stationId: checkinStationId,
        delayMinutes,
        note: checkinNote,
      });
      setCheckins((prev) => [res.checkin, ...prev]);
      setCheckinNote('');
      setCheckinStatus(
        lang === 'bn' ? 'ফ্যামিলির জন্য আপনার লাইভ অবস্থান আপডেট হয়েছে!' : 'Family train check-in posted!',
      );
    } catch {
      setCheckinStatus('Failed to post check-in.');
    }
  }

  return (
    <>
      {/* 1. Coach Position Guide ("আপনার বগি কোথায় থামবে") */}
      <section className="card">
        <div className="card-header">
          <div>
            <h1 className="section-title">
              {lang === 'bn' ? 'আপনার বগি কোথায় থামবে' : 'Platform Coach Position Guide'}
            </h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'ট্রেন থামার আগেই প্ল্যাটফর্মের ঠিক জায়গায় দাঁড়ান। অফলাইনেও কাজ করে, স্ট্যান্ডিং টিকিটের কোচ নম্বরেও চলে।'
                : 'Stand at the right platform zone before the train arrives. Works offline.'}
            </p>
          </div>
          <span className="badge badge-brand">{selectedTrain.rakeType}</span>
        </div>

        <div className="grid-2" style={{ marginBottom: '12px' }}>
          <div className="field">
            <label htmlFor="coach-train">{lang === 'bn' ? 'ট্রেন বাছাই করুন' : 'Select Train'}</label>
            <select
              id="coach-train"
              className="select"
              value={selectedTrain.number}
              onChange={(e) => setSelectedTrainNo(e.target.value)}
            >
              {TRAINS.map((tr) => (
                <option key={tr.number} value={tr.number}>
                  {tr.number} — {lang === 'bn' ? tr.nameBn : tr.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="coach-code">{lang === 'bn' ? 'আপনার কোচ / বগি' : 'Your Coach Code'}</label>
            <select
              id="coach-code"
              className="select"
              value={selectedCoachCode}
              onChange={(e) => setSelectedCoachCode(e.target.value)}
            >
              {selectedTrain.coaches
                .filter((c) => c.classCode !== 'ENGINE' && c.classCode !== 'POWER')
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.labelBn}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {/* Visual Rake Strip */}
        <div className="rake-strip" role="list" aria-label="Coach sequence from engine">
          {selectedTrain.coaches.map((c, idx) => {
            const isSelected = c.code === selectedCoachCode;
            return (
              <button
                key={c.code}
                type="button"
                role="listitem"
                className={`coach-box ${isSelected ? 'active' : ''} ${c.classCode === 'ENGINE' ? 'engine' : ''}`}
                onClick={() => setSelectedCoachCode(c.code)}
              >
                <div className="coach-code">{c.classCode === 'ENGINE' ? 'LOCO' : c.code}</div>
                <div className="coach-class">{c.classCode}</div>
                <div className="coach-class">#{idx}</div>
              </button>
            );
          })}
        </div>

        {coachLocation && (
          <div className="notice-banner notice-info" style={{ marginTop: '8px' }}>
            <Icon name="pin" />
            <div>
              <strong>
                {coachLocation.coach.code} ({coachLocation.coach.labelBn}) —{' '}
                {lang === 'bn' ? coachLocation.platformZoneBn : coachLocation.platformZoneEn}
              </strong>
              <div className="muted">
                {lang === 'bn'
                  ? `ইঞ্জিন থেকে ${coachLocation.positionFromEngine} নম্বর বগি (মোট ${coachLocation.totalCoaches}টি বগি/ইউনিট)। রেলওয়ে মাঝেমধ্যে রেক উল্টে দিতে পারে—প্ল্যাটফর্মে ইঞ্জিনের দিক দেখে নেবেন।`
                  : `Position #${coachLocation.positionFromEngine} behind Engine (out of ${coachLocation.totalCoaches} units). Always verify engine direction on platform.`}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. Station Board (±1 Hour / ±2 Hour) */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="section-title">
              {lang === 'bn' ? 'স্টেশন বোর্ড' : 'Station Board (±1h / ±2h)'}
            </h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn' ? `বর্তমান ঢাকা সময়: ${nowDhaka.hhmm}` : `Current Dhaka Time: ${nowDhaka.hhmm}`}
            </p>
          </div>
          <div className="row-actions">
            <select
              aria-label="Station"
              className="select"
              style={{ width: 'auto' }}
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
            >
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn} ({s.code})
                </option>
              ))}
            </select>
            <select
              aria-label="Time window"
              className="select"
              style={{ width: 'auto' }}
              value={windowMinutes}
              onChange={(e) => setWindowMinutes(Number(e.target.value))}
            >
              <option value={60}>±1 {lang === 'bn' ? 'ঘণ্টা' : 'Hour'}</option>
              <option value={180}>±3 {lang === 'bn' ? 'ঘণ্টা' : 'Hours'}</option>
              <option value={720}>{lang === 'bn' ? 'সারাদিন (২৪ ঘণ্টা)' : 'Full Day (24h)'}</option>
            </select>
          </div>
        </div>

        {boardEntries.length === 0 ? (
          <div className="card-subtle muted">
            {lang === 'bn'
              ? 'এই সময়সীমায় কোনো নির্ধারিত ট্রেন নেই। ওপর থেকে ±৩ ঘণ্টা বা সারাদিন বেছে দেখুন।'
              : 'No scheduled intercity trains within this window. Switch to ±3 Hours or Full Day above.'}
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Station departure and arrival board" className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{lang === 'bn' ? 'ট্রেন' : 'Train'}</th>
                  <th>{lang === 'bn' ? 'রুট' : 'Route'}</th>
                  <th>{lang === 'bn' ? 'আগমন / প্রস্থান' : 'Arr / Dep'}</th>
                  <th>{lang === 'bn' ? 'অবস্থা (শিডিউল)' : 'Scheduled Status'}</th>
                </tr>
              </thead>
              <tbody>
                {boardEntries.map((entry) => (
                  <tr key={`${entry.trainNumber}-${entry.departure ?? entry.arrival}`}>
                    <th>
                      {lang === 'bn' ? entry.trainNameBn : entry.trainNameEn}{' '}
                      <span className="mono muted">({entry.trainNumber})</span>
                    </th>
                    <td>
                      {entry.originNameBn} → {entry.destinationNameBn}
                    </td>
                    <td className="mono">
                      {entry.arrival ?? '—'} / <strong>{entry.departure ?? '—'}</strong>
                    </td>
                    <td>
                      {entry.isOffDay ? (
                        <span className="badge badge-danger">{lang === 'bn' ? 'আজ বন্ধ' : 'Off Day'}</span>
                      ) : entry.status === 'AT_STATION' ? (
                        <span className="badge badge-brand">{lang === 'bn' ? 'স্টেশনে (সময়সূচি)' : 'Due Now'}</span>
                      ) : entry.status === 'UPCOMING' ? (
                        <span className="badge badge-info">
                          +{entry.deltaMinutes}m
                        </span>
                      ) : (
                        <span className="badge badge-neutral">
                          {entry.deltaMinutes}m {lang === 'bn' ? 'আগে' : 'ago'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Private Family "আমি ট্রেনে আছি" Live Check-in + Official/BD Train Tracking Handoff */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="section-title">
              {lang === 'bn' ? 'ফ্যামিলি লাইভ ট্র্যাক ("আমি ট্রেনে আছি")' : 'Private Family Live Train Relay'}
            </h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'পরিবারের কেউ ট্রেনে থাকলে ১ ট্যাপে স্টেশন ও লেট শেয়ার করুন—শুধু পরিবারের সদস্যরাই দেখবেন। পাবলিক ক্রাউডসোর্সড ম্যাপের জন্য BD Train Tracking বা 16318 ব্যবহার করুন।'
                : 'Family members on board can post station + delay updates privately. Use 16318 SMS or BD Train Tracking for public crowdsourced tracking.'}
            </p>
          </div>
          <div className="row-actions">
            <a href={buildOfficial16318SmsUri(selectedTrain.number)} className="btn btn-sm">
              <Icon name="message" size={16} /> 16318 SMS ({selectedTrain.number})
            </a>
            <a
              href={BD_TRAIN_TRACKING_PLAY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-sm"
            >
              <Icon name="pin" size={16} /> BD Train Tracking
            </a>
          </div>
        </div>

        <form onSubmit={handleSubmitCheckin} className="grid-3" style={{ marginBottom: '12px' }}>
          <div className="field">
            <label htmlFor="chk-station">{lang === 'bn' ? 'বর্তমান / পার হওয়া স্টেশন' : 'Current / Passed Station'}</label>
            <select
              id="chk-station"
              className="select"
              value={checkinStationId}
              onChange={(e) => setCheckinStationId(e.target.value)}
            >
              {selectedTrain.stops.map((s) => (
                <option key={s.stationId} value={s.stationId}>
                  {STATION_BY_ID[s.stationId]?.nameBn} ({s.departure ?? s.arrival})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="chk-delay">{lang === 'bn' ? 'লেট (মিনিট)' : 'Delay (minutes)'}</label>
            <input
              id="chk-delay"
              type="number"
              className="input"
              value={delayMinutes}
              onChange={(e) => setDelayMinutes(Number(e.target.value))}
            />
          </div>

          <div className="field">
            <label htmlFor="chk-note">{lang === 'bn' ? 'সংক্ষিপ্ত বার্তা' : 'Short Note'}</label>
            <input
              id="chk-note"
              className="input"
              value={checkinNote}
              onChange={(e) => setCheckinNote(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: স্টেশনে রিসিভ করতে আসো' : 'e.g. Passing Tangail, see you soon'}
            />
          </div>

          <div>
            <button type="submit" className="btn btn-primary">
              <Icon name="train" size={16} /> {lang === 'bn' ? 'ফ্যামিলিকে অবস্থান জানান' : 'Share Live Family Update'}
            </button>
          </div>
        </form>

        {checkinStatus && (
          <div className="notice-banner notice-info" style={{ marginBottom: '10px' }}>
            <Icon name="info" />
            <span>{checkinStatus}</span>
          </div>
        )}

        {checkins.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {checkins.map((c) => (
              <div key={c.id} className="card-subtle row-actions" style={{ justifyContent: 'space-between' }}>
                <div>
                  <strong>{c.userName}</strong> · {STATION_BY_ID[c.stationId]?.nameBn ?? c.stationId}{' '}
                  <span className={`badge ${c.delayMinutes > 10 ? 'badge-warning' : 'badge-brand'}`}>
                    {c.delayMinutes > 0 ? `+${c.delayMinutes} min late` : 'On Time'}
                  </span>
                  {c.note && <div className="muted">{c.note}</div>}
                </div>
                <span className="muted mono">{new Date(c.createdAt).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
