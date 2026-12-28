import { useMemo, useState } from 'react';
import { addDaysToIsoDate, buildOfficialPortalUrl, getDhakaTodayIso } from '../../../shared/booking-window';
import { STATION_BY_ID, TRAIN_BY_NUMBER, TRAINS } from '../../../shared/br-data';
import { calculateTicketNeed, makePairKey, MAX_TICKETS_PER_ID, planSplitJourney, resolveOriginDateForBoarding } from '../../../shared/planner';
import { makeSampleExtensionSnapshot, parseExtensionSnapshot } from '../../../shared/snapshot';
import type { ObservationState, SeatClassCode, SeatObservation } from '../../../shared/types';
import { Icon } from '../components/Icon';
import type { Lang } from '../i18n';

interface SplitMatrixPageProps {
  lang: Lang;
  initialTrain?: string;
  initialFrom?: string;
  initialTo?: string;
  initialDate?: string;
  initialClass?: SeatClassCode;
}

interface CellDraft {
  state: ObservationState;
  count: number;
  observedAt?: string | null;
  validUntil?: string | null;
  source?: 'manual' | 'extension';
}

export function SplitMatrixPage({
  lang,
  initialTrain = '705',
  initialFrom = 'dhaka',
  initialTo = 'santahar',
  initialDate,
  initialClass = 'SNIGDHA',
}: SplitMatrixPageProps) {
  const [trainNumber, setTrainNumber] = useState(initialTrain);
  const train = TRAIN_BY_NUMBER[trainNumber] ?? TRAINS[0];

  const [fromId, setFromId] = useState(initialFrom);
  const [toId, setToId] = useState(initialTo);
  const [boardingDate, setBoardingDate] = useState(() => initialDate || addDaysToIsoDate(getDhakaTodayIso(), 5));
  const [classCode, setClassCode] = useState<SeatClassCode>(initialClass);
  const [qty, setQty] = useState(4);

  // Store user/extension-entered seat counts keyed by "fromSeq->toSeq"
  const [drafts, setDrafts] = useState<Record<string, CellDraft>>({});
  const [snapshotJson, setSnapshotJson] = useState('');
  const [snapshotMsg, setSnapshotMsg] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);

  const fromStop = train.stops.find((s) => s.stationId === fromId) ?? train.stops[0];
  const toStop = train.stops.find((s) => s.stationId === toId) ?? train.stops[train.stops.length - 1];

  // Relevant intermediate stops (Priority Hubs first!)
  const intermediateStops = useMemo(() => {
    if (!fromStop || !toStop || fromStop.seq >= toStop.seq) return [];
    const between = train.stops.filter((s) => s.seq > fromStop.seq && s.seq < toStop.seq);
    return [...between].sort((a, b) => {
      const ap = train.priorityHubIds.includes(a.stationId) ? 0 : 1;
      const bp = train.priorityHubIds.includes(b.stationId) ? 0 : 1;
      return ap - bp || a.seq - b.seq;
    });
  }, [train, fromStop, toStop]);

  function handleImportSnapshot() {
    setSnapshotMsg(null);
    const res = parseExtensionSnapshot(snapshotJson);
    if (!res.ok) {
      setSnapshotMsg({ tone: 'warning', text: `Snapshot rejected: ${res.error}` });
      return;
    }
    if (res.trainNumber && TRAIN_BY_NUMBER[res.trainNumber]) {
      setTrainNumber(res.trainNumber);
    }
    if (res.boardingDate) setBoardingDate(res.boardingDate);
    if (res.classCode) setClassCode(res.classCode);

    const nextDrafts: Record<string, CellDraft> = {};
    for (const obs of res.observations) {
      nextDrafts[`${obs.fromSeq}->${obs.toSeq}`] = {
        state: obs.state,
        count: obs.count ?? 0,
        observedAt: obs.observedAt,
        validUntil: obs.validUntil,
        source: 'extension',
      };
    }
    setDrafts(nextDrafts);
    setSnapshotMsg({
      tone: 'info',
      text:
        lang === 'bn'
          ? `Extension snapshot থেকে ${res.importedCount}টি পেয়ার লোড হয়েছে।`
          : `Imported ${res.importedCount} seat pairs from extension snapshot.`,
    });
  }

  function loadDemoScenario() {
    if (!fromStop || !toStop || intermediateStops.length === 0) return;
    const next: Record<string, CellDraft> = {};
    // Direct = 1 seat (insufficient for 4)
    next[`${fromStop.seq}->${toStop.seq}`] = { state: 'KNOWN', count: 1 };
    intermediateStops.forEach((hub, idx) => {
      if (idx === 0) {
        next[`${fromStop.seq}->${hub.seq}`] = { state: 'KNOWN', count: 6 };
        next[`${hub.seq}->${toStop.seq}`] = { state: 'KNOWN', count: 4 };
      } else if (idx === 1) {
        next[`${fromStop.seq}->${hub.seq}`] = { state: 'KNOWN', count: 3 };
        next[`${hub.seq}->${toStop.seq}`] = { state: 'KNOWN', count: 5 };
      } else {
        next[`${fromStop.seq}->${hub.seq}`] = { state: 'UNKNOWN', count: 0 };
        next[`${hub.seq}->${toStop.seq}`] = { state: 'UNKNOWN', count: 0 };
      }
    });
    setDrafts(next);
  }

  function updateCell(key: string, patch: Partial<CellDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [key]: { state: prev[key]?.state ?? 'UNKNOWN', count: prev[key]?.count ?? 0, ...patch },
    }));
  }

  const observations: SeatObservation[] = useMemo(() => {
    const nowIso = new Date().toISOString();
    const validIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    return Object.entries(drafts).map(([rawKey, val]) => {
      const [f, t] = rawKey.split('->').map(Number);
      return {
        fromSeq: f,
        toSeq: t,
        classCode,
        state: val.state,
        count: val.state === 'KNOWN' ? val.count : null,
        observedAt: val.state === 'KNOWN' ? (val.observedAt ?? nowIso) : null,
        validUntil: val.state === 'KNOWN' ? (val.validUntil ?? validIso) : null,
        source: val.source ?? 'manual',
      };
    });
  }, [drafts, classCode]);

  const planResult = useMemo(
    () =>
      planSplitJourney({
        train,
        fromStationId: fromStop.stationId,
        toStationId: toStop.stationId,
        boardingDateIso: boardingDate,
        classCode,
        requiredSeats: qty,
        observations,
      }),
    [train, fromStop, toStop, boardingDate, classCode, qty, observations],
  );

  const ticketNeed = calculateTicketNeed(planResult.bestCandidate?.legs.length ?? 0, planResult.requiredSeats);

  const originInfo = resolveOriginDateForBoarding(train, fromStop.stationId, boardingDate);

  return (
    <>
      <section className="card">
        <div className="card-header">
          <div>
            <h1 className="section-title">
              {lang === 'bn' ? 'স্মার্ট ব্রেক-জার্নি ও স্প্লিট ম্যাট্রিক্স' : 'Smart Split-Journey Matrix'}
            </h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'সরাসরি সিট না থাকলে কোটা-সমৃদ্ধ প্রধান জংশনগুলো আগে যাচাই করুন (১–৪ জন)। পুরোনো/অজানা তথ্য কখনো ০ ধরা হয় না।'
                : 'Checks high-quota Priority Junction Hubs first (1–4 seats). STALE/UNKNOWN data is never coerced to 0.'}
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadDemoScenario}>
            {lang === 'bn' ? 'নমুনা ডেটা লোড করুন' : 'Load 4-Seat Demo'}
          </button>
        </div>

        <div className="grid-3">
          <div className="field">
            <label htmlFor="sm-train">{lang === 'bn' ? 'ট্রেন নির্বাচন' : 'Train'}</label>
            <select
              id="sm-train"
              className="select"
              value={train.number}
              onChange={(e) => {
                const nextTr = TRAIN_BY_NUMBER[e.target.value];
                setTrainNumber(e.target.value);
                if (nextTr) {
                  setFromId(nextTr.stops[0].stationId);
                  setToId(nextTr.stops[nextTr.stops.length - 1].stationId);
                  setDrafts({});
                }
              }}
            >
              {TRAINS.map((tr) => (
                <option key={tr.number} value={tr.number}>
                  {tr.number} — {lang === 'bn' ? tr.nameBn : tr.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="sm-from">{lang === 'bn' ? 'উঠবেন যেখান থেকে' : 'Boarding Stop'}</label>
            <select id="sm-from" className="select" value={fromStop.stationId} onChange={(e) => setFromId(e.target.value)}>
              {train.stops.map((s) => (
                <option key={s.stationId} value={s.stationId}>
                  {s.seq}. {STATION_BY_ID[s.stationId]?.nameBn} ({s.departure ?? s.arrival})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="sm-to">{lang === 'bn' ? 'নামবেন যেখানে' : 'Destination Stop'}</label>
            <select id="sm-to" className="select" value={toStop.stationId} onChange={(e) => setToId(e.target.value)}>
              {train.stops.map((s) => (
                <option key={s.stationId} value={s.stationId}>
                  {s.seq}. {STATION_BY_ID[s.stationId]?.nameBn} ({s.arrival ?? s.departure})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="sm-date">{lang === 'bn' ? 'বোর্ডিং তারিখ' : 'Boarding Date'}</label>
            <input
              id="sm-date"
              type="date"
              className="input"
              value={boardingDate}
              onChange={(e) => setBoardingDate(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="sm-class">{lang === 'bn' ? 'শ্রেণি' : 'Class'}</label>
            <select
              id="sm-class"
              className="select"
              value={classCode}
              onChange={(e) => setClassCode(e.target.value as SeatClassCode)}
            >
              {train.classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="sm-qty">{lang === 'bn' ? 'প্রয়োজনীয় সিট (১–৪)' : 'Required Seats (1–4)'}</label>
            <select id="sm-qty" className="select" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} {lang === 'bn' ? 'টি সিট' : 'Seats'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {originInfo.boardingDayOffset > 0 && (
          <div className="notice-banner notice-info" style={{ marginTop: '12px' }}>
            <Icon name="moon" />
            <span>
              {lang === 'bn'
                ? `ওভারনাইট ট্রেন: ${boardingDate} তারিখে বোর্ডিং করতে হলে মূল ট্রেনটি ${originInfo.originDateIso} তারিখে যাত্রা শুরু করবে।`
                : `Overnight Run: Boarding on ${boardingDate} corresponds to origin run date ${originInfo.originDateIso}.`}
            </span>
          </div>
        )}

        <details className="card-subtle" style={{ marginTop: '12px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
            {lang === 'bn'
              ? 'RAR-Rail-Assist Extension Snapshot ইমপোর্ট (অপশনাল)'
              : 'RAR-Rail-Assist Extension Snapshot Import (Optional)'}
          </summary>
          <p className="muted" style={{ margin: '8px 0' }}>
            {lang === 'bn'
              ? 'ডেস্কটপ Chrome Extension থেকে কপি করা স্যানিটাইজড সিট-কাউন্ট JSON এখানে পেস্ট করুন। কোনো টোকেন, কুকি, OTP বা PNR থাকলে স্বয়ংক্রিয়ভাবে ব্লক হবে।'
              : 'Paste sanitized seat-count JSON copied from desktop RAR-Rail-Assist. Any token, cookie, OTP, or PNR field is automatically rejected.'}
          </p>
          <textarea
            aria-label={lang === 'bn' ? 'Extension Snapshot JSON' : 'Extension Snapshot JSON'}
            className="input mono"
            rows={5}
            style={{ width: '100%', fontSize: '0.82rem' }}
            placeholder='{"schemaVersion":1,"trainNumber":"705","boardingDate":"2027-01-10","classCode":"SNIGDHA","observedAt":"...","pairs":[...]}'
            value={snapshotJson}
            onChange={(e) => setSnapshotJson(e.target.value)}
          />
          <div className="row-actions" style={{ marginTop: '8px' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSnapshotJson(makeSampleExtensionSnapshot(train.number, boardingDate));
                setSnapshotMsg(null);
              }}
            >
              <Icon name="file" size={16} /> {lang === 'bn' ? 'নমুনা JSON লোড করুন' : 'Load Sample JSON'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!snapshotJson.trim()}
              onClick={handleImportSnapshot}
            >
              <Icon name="download" size={16} /> {lang === 'bn' ? 'Snapshot ইমপোর্ট করুন' : 'Import Snapshot'}
            </button>
          </div>
          {snapshotMsg && (
            <div className={`notice-banner notice-${snapshotMsg.tone}`} style={{ marginTop: '8px' }} role="status">
              <Icon name={snapshotMsg.tone === 'info' ? 'check' : 'alert'} />
              <span>{snapshotMsg.text}</span>
            </div>
          )}
        </details>
      </section>

      {/* Planner Decision Banner */}
      <section className="card">
        <div className="card-header">
          <h2 className="section-title">
            {planResult.status === 'DIRECT_AVAILABLE' && (lang === 'bn' ? 'সরাসরি টিকিট সম্ভব' : 'Direct Available')}
            {planResult.status === 'SPLIT_AVAILABLE' && (lang === 'bn' ? 'সেরা ১-ব্রেক পথ পাওয়া গেছে' : 'Recommended Split')}
            {planResult.status === 'INCOMPLETE_DATA' && (lang === 'bn' ? 'সিদ্ধান্ত স্থগিত — অসম্পূর্ণ বা পুরোনো তথ্য' : 'Incomplete Data')}
            {planResult.status === 'NO_PATH' && (lang === 'bn' ? 'পর্যাপ্ত সিট নেই' : 'No Valid Path')}
          </h2>
        </div>

        {planResult.bestCandidate ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="notice-banner notice-info">
              <Icon name="info" />
              <span>
                {lang === 'bn'
                  ? `সর্বনিম্ন প্রাপ্য সিট: ${planResult.bestCandidate.bottleneckSeats}টি · আনুমানিক মোট ভাড়া: ৳${planResult.bestCandidate.estimatedTotalFareBdt}/জন। আলাদা টিকিটে একই কোচ বা পাশাপাশি বসা নিশ্চিত নয়—পোর্টালে কোচ যাচাই করে কিনুন।`
                  : `Bottleneck seats: ${planResult.bestCandidate.bottleneckSeats} · Est. combined fare: ৳${planResult.bestCandidate.estimatedTotalFareBdt}/pax. Separate tickets do not guarantee same coach/adjacent seats.`}
              </span>
            </div>

            {ticketNeed.exceedsSingleId && (
              <div className="notice-banner notice-warning" role="status">
                <Icon name="alert" />
                <span>
                  {lang === 'bn'
                    ? `মোট ${ticketNeed.totalTickets}টি টিকিট লাগবে (${planResult.requiredSeats} জন × ${planResult.bestCandidate.legs.length} Leg)। এক ID দিয়ে এক যাত্রায় সর্বোচ্চ ${MAX_TICKETS_PER_ID}টি টিকিট কাটা যায়, তাই ${ticketNeed.idsNeeded}টি আলাদা Verified ID প্রস্তুত রাখুন।`
                    : `You need ${ticketNeed.totalTickets} tickets in total (${planResult.requiredSeats} passengers × ${planResult.bestCandidate.legs.length} legs). One ID can buy at most ${MAX_TICKETS_PER_ID} tickets per journey, so keep ${ticketNeed.idsNeeded} separate verified IDs ready.`}
                </span>
              </div>
            )}

            <div className="grid-2">
              {planResult.bestCandidate.legs.map((leg, idx) => (
                <div key={idx} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="row-actions" style={{ justifyContent: 'space-between' }}>
                    <strong>
                      Leg {idx + 1}: {leg.fromStation.nameBn} → {leg.toStation.nameBn}
                    </strong>
                    <span className="badge badge-brand">
                      {lang === 'bn'
                        ? `খালি: ${leg.availableCount} সিট · কিনবেন: ${planResult.requiredSeats}টি`
                        : `${leg.availableCount} available · buy ${planResult.requiredSeats}`}
                    </span>
                  </div>
                  <div className="muted">
                    {leg.fromStop.departure ?? leg.fromStop.arrival} → {leg.toStop.arrival ?? leg.toStop.departure} ·
                    ~৳{leg.estimatedFareBdt}
                  </div>
                  <a href={leg.portalUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                    <Icon name="external" size={16} /> {lang === 'bn' ? `Leg ${idx + 1} পোর্টালে খুলুন` : `Open Leg ${idx + 1} on Portal`}
                  </a>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            {lang === 'bn'
              ? 'নিচের টেবিলে অফিশিয়াল পোর্টালে দেখে পাওয়া সিট সংখ্যা দিন অথবা "নমুনা ডেটা লোড করুন" চাপুন। পোর্টালে দ্রুত চেক করতে প্রতিটি সারির ১-ক্লিক লিংক ব্যবহার করুন।'
              : 'Check the official portal using the 1-click links below and enter observed seat counts, or click "Load 4-Seat Demo" to test.'}
          </p>
        )}
      </section>

      {/* Priority Hubs Quick-Check Table (Modern Web Guidance accessible responsive table) */}
      <section className="card">
        <div className="card-header">
          <h2 className="section-title">
            {lang === 'bn' ? '১-ব্রেক হাব যাচাই টেবিল (মোট ' : '1-Break Hub Matrix ('}
            {1 + intermediateStops.length * 2} {lang === 'bn' ? 'টি পেয়ার)' : 'pairs)'}
          </h2>
          <span className="muted">
            {lang === 'bn' ? 'প্রধান কোটা হাব সবার ওপরে সাজানো' : 'Priority quota hubs sorted first'}
          </span>
        </div>

        <div tabIndex={0} role="region" aria-labelledby="split-table-caption" className="table-wrapper">
          <table className="data-table">
            <caption id="split-table-caption">
              {train.nameBn} ({train.number}) · {classCode} · {boardingDate}
            </caption>
            <thead>
              <tr>
                <th>{lang === 'bn' ? 'রুট অংশ (Pair)' : 'Segment Pair'}</th>
                <th>{lang === 'bn' ? 'পোর্টাল লিংক' : 'Portal Check'}</th>
                <th>{lang === 'bn' ? 'তথ্যের অবস্থা' : 'State'}</th>
                <th>{lang === 'bn' ? 'সিট সংখ্যা' : 'Count'}</th>
              </tr>
            </thead>
            <tbody>
              {/* Direct Row */}
              {(() => {
                const key = `${fromStop.seq}->${toStop.seq}`;
                const cell = drafts[key] ?? { state: 'UNKNOWN', count: 0 };
                const url = buildOfficialPortalUrl(
                  STATION_BY_ID[fromStop.stationId],
                  STATION_BY_ID[toStop.stationId],
                  boardingDate,
                  classCode,
                );
                return (
                  <tr key={key}>
                    <th>
                      {lang === 'bn' ? 'সরাসরি:' : 'Direct:'} {STATION_BY_ID[fromStop.stationId]?.nameBn} → {STATION_BY_ID[toStop.stationId]?.nameBn}
                    </th>
                    <td>
                      <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                        <Icon name="external" size={16} /> {lang === 'bn' ? 'দেখুন' : 'Check'}
                      </a>
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ minHeight: '32px', padding: '4px 8px' }}
                        value={cell.state}
                        onChange={(e) => updateCell(key, { state: e.target.value as ObservationState })}
                      >
                        <option value="UNKNOWN">{lang === 'bn' ? 'অজানা' : 'Unknown'}</option>
                        <option value="KNOWN">{lang === 'bn' ? 'জানা আছে' : 'Known'}</option>
                        <option value="STALE">{lang === 'bn' ? 'পুরোনো' : 'Stale'}</option>
                        <option value="ERROR">{lang === 'bn' ? 'ত্রুটি' : 'Error'}</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        className="input"
                        style={{ width: '80px', minHeight: '32px', padding: '4px 8px' }}
                        disabled={cell.state !== 'KNOWN'}
                        value={cell.state === 'KNOWN' ? cell.count : ''}
                        placeholder="—"
                        onChange={(e) => updateCell(key, { state: 'KNOWN', count: Math.max(0, Number(e.target.value)) })}
                      />
                    </td>
                  </tr>
                );
              })()}

              {/* Intermediate Hub Leg Pairs */}
              {intermediateStops.flatMap((hub) => {
                const isPriority = train.priorityHubIds.includes(hub.stationId);
                const pairs = [
                  { from: fromStop, to: hub, tag: isPriority ? `${lang === 'bn' ? 'প্রধান হাব' : 'Priority'} · Leg 1` : 'Leg 1' },
                  { from: hub, to: toStop, tag: isPriority ? `${lang === 'bn' ? 'প্রধান হাব' : 'Priority'} · Leg 2` : 'Leg 2' },
                ];
                return pairs.map(({ from, to, tag }) => {
                  const key = `${from.seq}->${to.seq}`;
                  const cell = drafts[key] ?? { state: 'UNKNOWN', count: 0 };
                  const url = buildOfficialPortalUrl(
                    STATION_BY_ID[from.stationId],
                    STATION_BY_ID[to.stationId],
                    boardingDate,
                    classCode,
                  );
                  return (
                    <tr key={makePairKey(from.seq, to.seq, classCode)}>
                      <th>
                        <span className={`badge ${isPriority ? 'badge-brand' : 'badge-neutral'}`} style={{ marginRight: '6px' }}>
                          {tag}
                        </span>
                        {STATION_BY_ID[from.stationId]?.nameBn} → {STATION_BY_ID[to.stationId]?.nameBn}
                      </th>
                      <td>
                        <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                          <Icon name="external" size={16} /> {lang === 'bn' ? 'দেখুন' : 'Check'}
                        </a>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ minHeight: '32px', padding: '4px 8px' }}
                          value={cell.state}
                          onChange={(e) => updateCell(key, { state: e.target.value as ObservationState })}
                        >
                          <option value="UNKNOWN">{lang === 'bn' ? 'অজানা' : 'Unknown'}</option>
                          <option value="KNOWN">{lang === 'bn' ? 'জানা আছে' : 'Known'}</option>
                          <option value="STALE">{lang === 'bn' ? 'পুরোনো' : 'Stale'}</option>
                          <option value="ERROR">{lang === 'bn' ? 'ত্রুটি' : 'Error'}</option>
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          max={200}
                          className="input"
                          style={{ width: '80px', minHeight: '32px', padding: '4px 8px' }}
                          disabled={cell.state !== 'KNOWN'}
                          value={cell.state === 'KNOWN' ? cell.count : ''}
                          placeholder="—"
                          onChange={(e) => updateCell(key, { state: 'KNOWN', count: Math.max(0, Number(e.target.value)) })}
                        />
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
