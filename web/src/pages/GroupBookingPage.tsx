import { useEffect, useState, type FormEvent } from 'react';
import { addDaysToIsoDate, buildOfficialPortalUrl, getDhakaTodayIso } from '../../../shared/booking-window';
import { STATION_BY_ID, STATIONS, TRAIN_BY_NUMBER, TRAINS } from '../../../shared/br-data';
import { buildDefaultGroupSlots, isValidTrainRoute } from '../../../shared/planner';
import type { GroupBookingPlan, PublicUser, SeatClassCode } from '../../../shared/types';
import { Icon } from '../components/Icon';
import type { Lang } from '../i18n';
import { api } from '../lib/api';
import { loadLocalGroupPlans, saveLocalGroupPlans } from '../lib/storage';

interface GroupBookingPageProps {
  lang: Lang;
  user: PublicUser | null;
  offlineMode: boolean;
}

const SLOT_STATUS = {
  ready: { bn: 'প্রস্তুত', en: 'Ready' },
  searching: { bn: 'খোঁজা হচ্ছে', en: 'Searching' },
  booked: { bn: 'বুক হয়েছে', en: 'Booked' },
} as const;

export function GroupBookingPage({ lang, user, offlineMode }: GroupBookingPageProps) {
  const [plans, setPlans] = useState<GroupBookingPlan[]>(() => loadLocalGroupPlans());
  const [title, setTitle] = useState('');
  const [trainNumber, setTrainNumber] = useState('705');
  const [fromId, setFromId] = useState('dhaka');
  const [toId, setToId] = useState('santahar');
  const [journeyDate, setJourneyDate] = useState(() => addDaysToIsoDate(getDhakaTodayIso(), 7));
  const [classCode, setClassCode] = useState<SeatClassCode>('SNIGDHA');
  const [totalSeats, setTotalSeats] = useState(8);
  const [targetCoach, setTargetCoach] = useState('CHA');
  const [statusMsg, setStatusMsg] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);

  useEffect(() => {
    if (!user || offlineMode) return;
    api
      .getGroupPlans()
      .then((res) => {
        setPlans(res.plans);
        saveLocalGroupPlans(res.plans);
      })
      .catch(() => {});
  }, [user, offlineMode]);

  async function handleCreatePlan(e: FormEvent) {
    e.preventDefault();
    setStatusMsg(null);

    if (!isValidTrainRoute(TRAIN_BY_NUMBER[trainNumber], fromId, toId)) {
      setStatusMsg({
        tone: 'warning',
        text:
          lang === 'bn'
            ? 'এই ট্রেন এই রুটে চলে না। ট্রেন বা স্টেশন বদলে আবার চেষ্টা করুন।'
            : 'This train does not run on this route. Change the train or stations and try again.',
      });
      return;
    }

    if (user && !offlineMode) {
      try {
        const res = await api.createGroupPlan({
          title: title || undefined,
          trainNumber,
          fromStationId: fromId,
          toStationId: toId,
          journeyDate,
          classCode,
          totalSeats,
          targetCoach,
        });
        const next = [res.plan, ...plans];
        setPlans(next);
        saveLocalGroupPlans(next);
        setTitle('');
        setStatusMsg({
          tone: 'info',
          text:
            lang === 'bn' ? 'ফ্যামিলি গ্রুপ প্ল্যান তৈরি ও সিঙ্ক হয়েছে।' : 'Family group plan created and synced.',
        });
        return;
      } catch {
        // fallback to local
      }
    }

    // Offline local creation
    const planId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const tr = TRAIN_BY_NUMBER[trainNumber];
    const generated = buildDefaultGroupSlots(totalSeats, targetCoach);
    const localPlan: GroupBookingPlan = {
      id: planId,
      ownerId: user?.id ?? 'offline',
      title: title.trim() || `${totalSeats}-Seat Family Plan (${tr?.nameEn ?? trainNumber})`,
      trainNumber,
      fromStationId: fromId,
      toStationId: toId,
      journeyDate,
      classCode,
      totalSeats,
      notes: '',
      createdAt: nowIso,
      slots: generated.map((s) => ({
        id: crypto.randomUUID(),
        planId,
        slotIndex: s.slotIndex,
        assigneeName: s.assigneeName,
        seatCount: s.seatCount,
        targetCoach: s.targetCoach,
        status: 'ready',
        bookedCoach: null,
        bookedSeats: null,
        updatedAt: nowIso,
      })),
    };
    const next = [localPlan, ...plans];
    setPlans(next);
    saveLocalGroupPlans(next);
    setTitle('');
    setStatusMsg({
      tone: 'info',
      text: lang === 'bn' ? 'অফলাইন গ্রুপ বুকিং প্ল্যান তৈরি হয়েছে।' : 'Group booking plan saved locally.',
    });
  }

  async function handleDeletePlan(planId: string) {
    const next = plans.filter((p) => p.id !== planId);
    setPlans(next);
    saveLocalGroupPlans(next);
    if (user && !offlineMode) {
      await api.deleteGroupPlan(planId).catch(() => {});
    }
  }

  async function handleMarkSlot(
    planId: string,
    slotId: string,
    status: 'ready' | 'searching' | 'booked',
    bookedCoach?: string,
    bookedSeats?: string,
  ) {
    const nextPlans = plans.map((p) => {
      if (p.id !== planId) return p;
      return {
        ...p,
        slots: p.slots.map((s) =>
          s.id === slotId
            ? {
                ...s,
                status,
                bookedCoach: status === 'booked' ? bookedCoach || s.targetCoach : null,
                bookedSeats: status === 'booked' ? bookedSeats || 'Booked' : null,
                updatedAt: new Date().toISOString(),
              }
            : s,
        ),
      };
    });
    setPlans(nextPlans);
    saveLocalGroupPlans(nextPlans);

    if (user && !offlineMode) {
      await api
        .updateGroupSlot(planId, slotId, {
          status,
          bookedCoach: status === 'booked' ? bookedCoach || null : null,
          bookedSeats: status === 'booked' ? bookedSeats || null : null,
        })
        .catch(() => {});
    }
  }

  return (
    <>
      <section className="card">
        <div className="card-header">
          <div>
            <h1 className="section-title">
              {lang === 'bn' ? 'ফ্যামিলি গ্রুপ বুকিং' : 'Family Group Booking'}
            </h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {lang === 'bn'
                ? 'বাংলাদেশ রেলওয়ের প্রতি NID-তে সর্বোচ্চ ৪ সিট নিয়ম মেনে ৮–১৬টি সিট ২–৪ জনের অ্যাকাউন্টে ভাগ করুন। প্রতিটি স্লটের নিজস্ব ১-ট্যাপ পোর্টাল লিংক ও লাইভ কোচ সিঙ্ক থাকবে—কোনো পাসওয়ার্ড বা OTP সার্ভারে যাবে না।'
                : 'Splits 5–16 family seats into compliant 1–4 seat NID slots with synchronized 1-tap official portal links & live coach claim tracking.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleCreatePlan} className="grid-3">
          <div className="field">
            <label htmlFor="gp-title">{lang === 'bn' ? 'ট্রিপের নাম' : 'Trip Title'}</label>
            <input
              id="gp-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: ঈদ ফ্যামিলি ট্রিপ (৮ জন)' : 'e.g. Family Trip (8 Seats)'}
            />
          </div>

          <div className="field">
            <label htmlFor="gp-train">{lang === 'bn' ? 'ট্রেন' : 'Train'}</label>
            <select id="gp-train" className="select" value={trainNumber} onChange={(e) => setTrainNumber(e.target.value)}>
              {TRAINS.map((tr) => (
                <option key={tr.number} value={tr.number}>
                  {tr.number} — {lang === 'bn' ? tr.nameBn : tr.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="gp-seats">{lang === 'bn' ? 'মোট ফ্যামিলি সিট (৫–১৬)' : 'Total Family Seats (1–16)'}</label>
            <input
              id="gp-seats"
              type="number"
              min={1}
              max={16}
              className="input"
              value={totalSeats}
              onChange={(e) => setTotalSeats(Math.max(1, Math.min(16, Number(e.target.value))))}
            />
          </div>

          <div className="field">
            <label htmlFor="gp-from">{lang === 'bn' ? 'যাত্রা শুরু' : 'From'}</label>
            <select id="gp-from" className="select" value={fromId} onChange={(e) => setFromId(e.target.value)}>
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="gp-to">{lang === 'bn' ? 'গন্তব্য' : 'To'}</label>
            <select id="gp-to" className="select" value={toId} onChange={(e) => setToId(e.target.value)}>
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="gp-date">{lang === 'bn' ? 'তারিখ' : 'Journey Date'}</label>
            <input
              id="gp-date"
              type="date"
              className="input"
              value={journeyDate}
              onChange={(e) => setJourneyDate(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="gp-class">{lang === 'bn' ? 'শ্রেণি' : 'Class'}</label>
            <select
              id="gp-class"
              className="select"
              value={classCode}
              onChange={(e) => setClassCode(e.target.value as SeatClassCode)}
            >
              <option value="SNIGDHA">SNIGDHA</option>
              <option value="S_CHAIR">S_CHAIR</option>
              <option value="AC_S">AC_S</option>
              <option value="AC_B">AC_B</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="gp-coach">{lang === 'bn' ? 'টার্গেট কোচ (সবাই একসাথে)' : 'Target Coach'}</label>
            <input
              id="gp-coach"
              className="input"
              value={targetCoach}
              onChange={(e) => setTargetCoach(e.target.value.toUpperCase())}
              placeholder="CHA"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              + {lang === 'bn' ? 'গ্রুপ প্ল্যান তৈরি করুন' : 'Create Group Plan'}
            </button>
          </div>
        </form>

        {statusMsg && (
          <div className={`notice-banner notice-${statusMsg.tone}`} style={{ marginTop: '12px' }} role="status">
            <Icon name={statusMsg.tone === 'info' ? 'check' : 'alert'} />
            <span>{statusMsg.text}</span>
          </div>
        )}
      </section>

      {/* Active Group Plans */}
      {plans.map((plan) => {
        const fromSt = STATION_BY_ID[plan.fromStationId];
        const toSt = STATION_BY_ID[plan.toStationId];
        const portalUrl =
          fromSt && toSt ? buildOfficialPortalUrl(fromSt, toSt, plan.journeyDate, plan.classCode) : '#';
        const bookedSlots = plan.slots.filter((s) => s.status === 'booked');
        const bookedSeatTotal = bookedSlots.reduce((acc, s) => acc + s.seatCount, 0);

        return (
          <section key={plan.id} className="card">
            <div className="card-header">
              <div>
                <h2 className="section-title">{plan.title}</h2>
                <div className="muted">
                  {fromSt?.nameBn} → {toSt?.nameBn} · {plan.journeyDate} · {plan.classCode} ·{' '}
                  <strong>
                    {bookedSeatTotal}/{plan.totalSeats} {lang === 'bn' ? 'সিট নিশ্চিত' : 'Seats Booked'}
                  </strong>
                </div>
              </div>
              <div className="row-actions">
                <span className={`badge ${bookedSeatTotal >= plan.totalSeats ? 'badge-brand' : 'badge-warning'}`}>
                  {plan.slots.length} NID Slots
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  aria-label={lang === 'bn' ? 'প্ল্যান মুছুন' : 'Delete plan'}
                  onClick={() => handleDeletePlan(plan.id)}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </div>

            {bookedSlots.length > 0 && bookedSeatTotal < plan.totalSeats && (
              <div className="notice-banner notice-info" style={{ marginBottom: '12px' }}>
                <Icon name="external" />
                <span>
                  {lang === 'bn'
                    ? `স্লট আপডেট: ${bookedSlots
                        .map((s) => `${s.assigneeName} (${s.bookedCoach}: ${s.bookedSeats})`)
                        .join(', ')} কনফার্ম হয়েছে! বাকি স্লটগুলো একই কোচের পাশের সিট টার্গেট করুন।`
                    : `Live Sync: ${bookedSlots
                        .map((s) => `${s.assigneeName} got ${s.bookedCoach} (${s.bookedSeats})`)
                        .join(', ')}. Remaining slots should target adjacent seats in the same coach!`}
                </span>
              </div>
            )}

            <div className="grid-2">
              {plan.slots.map((slot) => (
                <div key={slot.id} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="row-actions" style={{ justifyContent: 'space-between' }}>
                    <strong>
                      Slot #{slot.slotIndex} · {slot.assigneeName}
                    </strong>
                    <span
                      className={`badge ${
                        slot.status === 'booked'
                          ? 'badge-brand'
                          : slot.status === 'searching'
                            ? 'badge-warning'
                            : 'badge-neutral'
                      }`}
                    >
                      {slot.seatCount} {lang === 'bn' ? 'সিট' : 'seats'} · {SLOT_STATUS[slot.status][lang]}
                    </span>
                  </div>

                  <div className="muted">
                    {lang === 'bn' ? 'টার্গেট কোচ:' : 'Target Coach:'} <strong className="mono">{slot.targetCoach}</strong>
                    {slot.bookedCoach && (
                      <>
                        {' '}
                        · <strong className="mono">{slot.bookedCoach} ({slot.bookedSeats})</strong>
                      </>
                    )}
                  </div>

                  <div className="row-actions">
                    <a
                      href={portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        if (slot.status === 'ready') handleMarkSlot(plan.id, slot.id, 'searching');
                      }}
                    >
                      <Icon name="external" size={16} /> {lang === 'bn' ? 'অফিশিয়াল পোর্টাল খুলুন' : 'Open Portal'}
                    </a>
                    {slot.status !== 'booked' ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          const seatsInput = window.prompt(
                            lang === 'bn'
                              ? 'বুক করা সিট নম্বর লিখুন (যেমন: 12,13,14,15):'
                              : 'Enter booked seat numbers (e.g. 12,13,14,15):',
                            '12,13,14,15',
                          );
                          if (seatsInput !== null) {
                            handleMarkSlot(plan.id, slot.id, 'booked', slot.targetCoach, seatsInput || 'Confirmed');
                          }
                        }}
                      >
                        <Icon name="check" size={16} /> {lang === 'bn' ? 'বুকড মার্ক করুন' : 'Mark Booked'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => handleMarkSlot(plan.id, slot.id, 'ready')}
                      >
                        <Icon name="refresh" size={16} /> Reset
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
