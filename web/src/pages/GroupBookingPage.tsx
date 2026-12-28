import { useEffect, useState, type FormEvent } from 'react';
import { buildOfficialPortalUrl } from '../../../shared/booking-window';
import { SEAT_CLASS_LABELS, STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { seatsGot } from '../../../shared/family-launch';
import { ANY_COACH, buildDefaultGroupSlots, isValidTrainRoute, MAX_GROUP_SEATS, splitGroupSeats } from '../../../shared/planner';
import type { GroupBookingPlan, GroupBookingSlot, SeatClassCode, TrainDefinition } from '../../../shared/types';
import { FamilyLaunch } from '../components/FamilyLaunch';
import { Inp, Sel } from '../components/fields';
import { Icon } from '../components/Icon';
import { Pick } from '../components/Pick';
import { api } from '../lib/api';
import {
  classOptions,
  coachName,
  coachOptions,
  formatDate,
  shareOnWhatsApp,
  stationName,
  stopOptions,
  trainLabel,
  trainOptions,
} from '../lib/format';
import { loadLocalGroupPlans, saveLocalGroupPlans } from '../lib/storage';
import { useUi } from '../lib/ui';

type SlotStatus = GroupBookingSlot['status'];

export function GroupBookingPage() {
  const { lang, T, user, online, say, trip } = useUi();
  const [plans, setPlans] = useState<GroupBookingPlan[]>(() => loadLocalGroupPlans());
  const [title, setTitle] = useState('');
  const [trainNumber, setTrainNumber] = useState('');
  const train: TrainDefinition | undefined = TRAIN_BY_NUMBER[trainNumber];
  const [fromId, setFromId] = useState(trip.from);
  const [toId, setToId] = useState(trip.to);
  const [journeyDate, setJourneyDate] = useState(trip.date);
  const [classCode, setClassCode] = useState<SeatClassCode>(trip.cls);
  const [totalSeats, setTotalSeats] = useState(5);
  const [targetCoach, setTargetCoach] = useState(ANY_COACH);
  const split = splitGroupSeats(totalSeats);

  function store(next: GroupBookingPlan[]) {
    setPlans(next);
    saveLocalGroupPlans(next);
  }

  useEffect(() => {
    if (!online) return;
    api
      .getGroupPlans()
      .then((res) => store(res.plans))
      .catch(() => {});
  }, [online]);

  function changeTrain(number: string) {
    const next = TRAIN_BY_NUMBER[number];
    setTrainNumber(number);
    if (!isValidTrainRoute(next, fromId, toId)) {
      setFromId(next.stops[0].stationId);
      setToId(next.stops[next.stops.length - 1].stationId);
    }
    const cls = next.classes.includes(classCode) ? classCode : next.classes[0];
    setClassCode(cls);
    setTargetCoach(ANY_COACH);
  }

  async function createPlan(e: FormEvent) {
    e.preventDefault();
    if (!train) {
      say(T('আগে ট্রেন বাছুন।', 'Choose the train first.'));
      return;
    }
    if (!isValidTrainRoute(train, fromId, toId)) {
      say(T('এই দিকে ট্রেনটি চলে না। স্টেশন বদলে আবার চেষ্টা করুন।', 'The train does not run this way. Change the stations.'));
      return;
    }
    const wanted = {
      trainNumber,
      fromStationId: fromId,
      toStationId: toId,
      journeyDate,
      classCode,
      totalSeats,
      targetCoach,
    };
    const planTitle = title.trim() || T(`ফ্যামিলি ট্রিপ (${totalSeats} জন)`, `Family trip (${totalSeats} people)`);
    if (online) {
      try {
        const res = await api.createGroupPlan({ ...wanted, title: planTitle });
        store([res.plan, ...plans]);
        setTitle('');
        say(T('গ্রুপ প্ল্যান তৈরি আর sync হয়েছে।', 'Group plan created and synced.'));
        return;
      } catch {
        // keep a copy on this phone instead
      }
    }
    const planId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    store([
      {
        ...wanted,
        id: planId,
        ownerId: user?.id ?? 'offline',
        title: planTitle,
        notes: '',
        createdAt: nowIso,
        slots: buildDefaultGroupSlots(totalSeats, targetCoach).map((slot) => ({
          ...slot,
          id: crypto.randomUUID(),
          planId,
          status: 'ready',
          bookedCoach: null,
          bookedSeats: null,
          updatedAt: nowIso,
        })),
      },
      ...plans,
    ]);
    setTitle('');
    say(T('Server-এ পৌঁছানো যায়নি। প্ল্যান শুধু এই ফোনে সেভ হয়েছে।', 'Server not reached. The plan is saved on this phone only.'));
  }

  async function deletePlan(planId: string) {
    store(plans.filter((p) => p.id !== planId));
    if (online) await api.deleteGroupPlan(planId).catch(() => {});
  }

  function markSlot(planId: string, slot: GroupBookingSlot, status: SlotStatus, coach = '', seats = '') {
    const booked = status === 'booked';
    return updateSlot(planId, slot, { status, bookedCoach: booked ? coach || slot.targetCoach : null, bookedSeats: booked ? seats || null : null });
  }

  async function updateSlot(
    planId: string,
    slot: GroupBookingSlot,
    patch: Partial<GroupBookingSlot>,
  ) {
    store(
      plans.map((p) =>
        p.id !== planId
          ? p
          : {
              ...p,
              slots: p.slots.map((s) => (s.id === slot.id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s)),
            },
      ),
    );
    if (online) await api.updateGroupSlot(planId, slot.id, patch).catch(() => {});
  }

  return (
    <>
      <div className="ph">
        <h1>{T('ফ্যামিলি গ্রুপ বুকিং', 'Family group booking')}</h1>
        <p className="mu">
          {T(
            'এক ID-তে সর্বোচ্চ 4 সিট, তাই বড় পরিবার কয়েকটি ID-তে ভাগ হয়ে টিকিট কাটে।',
            'One ID can buy 4 seats at most, so a bigger family splits over several IDs.',
          )}
        </p>
      </div>

      <div className="cols c2">
        <form className="card" onSubmit={createPlan}>
          <div className="row sb">
            <h2>{T('নতুন প্ল্যান', 'New plan')}</h2>
            <span className="tag g" role="status">
              {T(`${split.length}টি ID: ${split.join(' + ')}`, `${split.length} ${split.length === 1 ? 'ID' : 'IDs'}: ${split.join(' + ')}`)}
            </span>
          </div>
          <Pick
            kind="train"
            label={T('ট্রেন', 'Train')}
            placeholder={T('ট্রেন বাছুন', 'Choose a train')}
            value={trainNumber}
            options={trainOptions(lang, fromId, toId)}
            onChange={changeTrain}
          />
          <div className="g2">
            <Pick kind="station" label={T('যাত্রা শুরু', 'From')} placeholder={T('স্টেশন বাছুন', 'Choose a station')} value={fromId} options={stopOptions(train, lang)} onChange={setFromId} />
            <Pick kind="station" label={T('গন্তব্য', 'To')} placeholder={T('স্টেশন বাছুন', 'Choose a station')} value={toId} options={stopOptions(train, lang)} onChange={setToId} />
            <Inp label={T('তারিখ', 'Date')} type="date" required value={journeyDate} onChange={setJourneyDate} />
            <SeatCount value={totalSeats} onChange={setTotalSeats} />
            <Sel
              label={T('শ্রেণি', 'Class')}
              value={classCode}
              options={classOptions(lang, train?.classes).map((o) => ({ ...o, label: SEAT_CLASS_LABELS[o.value as SeatClassCode][lang].replace(/ \(.*\)/, '') }))}
              onChange={(c) => {
                setClassCode(c as SeatClassCode);
                setTargetCoach(ANY_COACH);
              }}
            />
            <Pick
              allowOther
              label={T('বগি', 'Coach')}
              placeholder={T('যেকোনো বগি', 'Any coach')}
              value={targetCoach}
              options={[{ value: ANY_COACH, label: T('যেকোনো বগি', 'Any coach') }, ...coachOptions(train)]}
              onChange={setTargetCoach}
            />
          </div>
          <Inp
            label={T('ট্রিপের নাম (ইচ্ছা হলে)', 'Trip name (optional)')}
            value={title}
            maxLength={80}
            onChange={setTitle}
            placeholder={T('ঈদ ফ্যামিলি ট্রিপ', 'Eid family trip')}
          />
          <button type="submit" className="b1">
            <Icon name="plus" /> {T('গ্রুপ প্ল্যান তৈরি করুন', 'Create group plan')}
          </button>
        </form>

        <div className="col">
          {plans.length === 0 && (
            <div className="card">
              <p className="mu">{T('এখনো কোনো প্ল্যান নেই।', 'No plans yet.')}</p>
            </div>
          )}
          {plans.map((plan, i) => (
            <PlanCard
              key={plan.id}
              startOpen={i === 0}
              plan={plan}
              onDelete={() => void deletePlan(plan.id)}
              onMark={(slot, status, coach, seats) => void markSlot(plan.id, slot, status, coach, seats)}
              onTargetCoach={(slot, targetCoach) => void updateSlot(plan.id, slot, { targetCoach })}
            />
          ))}
        </div>
      </div>
    </>
  );
}

/** Any group size: step by one or type it. */
function SeatCount({ value, onChange }: { value: number; onChange: (seats: number) => void }) {
  const { T } = useUi();
  // What is being typed; it may be empty for a moment
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.max(1, Math.min(MAX_GROUP_SEATS, n));

  function set(seats: number) {
    setDraft(null);
    onChange(clamp(seats));
  }

  return (
    <div className="f">
      <span id="group-seats">{T('মোট সিট', 'Total seats')}</span>
      <div className="stepper">
        <button type="button" className="ib" onClick={() => set(value - 1)} disabled={value <= 1} aria-label={T('একটি কমান', 'One fewer')}>
          <Icon name="minus" />
        </button>
        <input
          aria-labelledby="group-seats"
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
        <button
          type="button"
          className="ib"
          onClick={() => set(value + 1)}
          disabled={value >= MAX_GROUP_SEATS}
          aria-label={T('একটি বাড়ান', 'One more')}
        >
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}

function PlanCard({
  plan,
  startOpen,
  onDelete,
  onMark,
  onTargetCoach,
}: {
  plan: GroupBookingPlan;
  startOpen: boolean;
  onDelete: () => void;
  onMark: (slot: GroupBookingSlot, status: SlotStatus, coach?: string, seats?: string) => void;
  onTargetCoach: (slot: GroupBookingSlot, coach: string) => void;
}) {
  const { lang, T, go } = useUi();
  const [open, setOpen] = useState(startOpen);
  const from = STATION_BY_ID[plan.fromStationId];
  const to = STATION_BY_ID[plan.toStationId];
  const portalUrl = from && to ? buildOfficialPortalUrl(from, to, plan.journeyDate, plan.classCode) : '#';
  const booked = plan.slots.filter((s) => s.status === 'booked');
  const bookedSeats = booked.reduce((sum, s) => sum + seatsGot(s), 0);
  const slotName = (slot: GroupBookingSlot) => T(`ফ্যামিলি ID ${slot.slotIndex}`, `Family ID ${slot.slotIndex}`);
  const slotSeats = (slot: GroupBookingSlot) => T(`${slot.seatCount} সিট`, `${slot.seatCount} seats`);
  const place = (slot: GroupBookingSlot) => `${coachName(slot.bookedCoach ?? slot.targetCoach, T)}${slot.bookedSeats ? ` · ${slot.bookedSeats}` : ''}`;
  const status: Record<SlotStatus, [string, string]> = {
    ready: ['tag', T('প্রস্তুত', 'Ready')],
    searching: ['tag a', T('খোঁজা হচ্ছে', 'Searching')],
    booked: ['tag g', T('বুক হয়েছে', 'Booked')],
  };

  function share() {
    shareOnWhatsApp(
      [
        plan.title,
        `${trainLabel(plan.trainNumber, lang)} · ${formatDate(plan.journeyDate, lang)}`,
        `${stationName(plan.fromStationId, lang)} → ${stationName(plan.toStationId, lang)} · ${plan.classCode}`,
        ...plan.slots.map((s) => `${slotName(s)}: ${slotSeats(s)}, ${place(s)} (${status[s.status][1]})`),
        portalUrl,
      ].join('\n'),
    );
  }

  return (
    <section className="card">
      <div className="row tp">
        <button type="button" className="plan-h gr" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="chevron" size={18} />
          <span className="gr">
            <b>{plan.title}</b>
            <span className="mu sm">
              {trainLabel(plan.trainNumber, lang)} · {stationName(plan.fromStationId, lang)} → {stationName(plan.toStationId, lang)} ·{' '}
              {formatDate(plan.journeyDate)} · {plan.classCode}
            </span>
          </span>
        </button>
        <button type="button" className="ib" onClick={share} aria-label={T('সবার ভাগ WhatsApp-এ পাঠান', "Send everyone's part on WhatsApp")}>
          <Icon name="whatsapp" />
        </button>
        <button type="button" className="ib" onClick={onDelete} aria-label={T('প্ল্যান মুছুন', 'Delete plan')}>
          <Icon name="trash" />
        </button>
      </div>
      <div className="row sm">
        <b>{T(`${bookedSeats} / ${plan.totalSeats} সিট নিশ্চিত`, `${bookedSeats} / ${plan.totalSeats} seats booked`)}</b>
        <div className="bar gr">
          <i style={{ width: `${(bookedSeats / plan.totalSeats) * 100}%` }} />
        </div>
      </div>
      {open && booked.length > 0 && bookedSeats < plan.totalSeats && (
        <div className="note g">
          <Icon name="check" />
          <div>
            {booked.map((s) => `${slotName(s)}: ${place(s)}`).join('; ')}
            {T('। বাকিরা আগে এই বগিতে দেখুন, না পেলে কাছের যেকোনো বগি নিন।', '. The others look in this coach first, then take any coach nearby.')}
          </div>
        </div>
      )}
      {open && (
        <FamilyLaunch
          plan={plan}
          onBooked={(slotId, held) => {
            const slot = plan.slots.find((s) => s.id === slotId);
            if (!slot) return;
            // Seats bought earlier for the same ID stay on the list
            const before = seatsGot(slot) > 0 && slot.bookedSeats ? `${slot.bookedSeats}, ` : '';
            onMark(slot, 'booked', held.coach, before + held.seats.map((seat) => seat.replace(/^.*-/, '')).join(', '));
          }}
        />
      )}
      {open && (
        <div className="slots">
          {plan.slots.map((slot) => (
            <SlotCard
              key={slot.id}
              slot={slot}
              name={slotName(slot)}
              detail={slot.status === 'booked' ? `${slotSeats(slot)} · ${place(slot)}` : slotSeats(slot)}
              train={TRAIN_BY_NUMBER[plan.trainNumber]}
              onTargetCoach={(coach) => onTargetCoach(slot, coach)}
              status={seatsGot(slot) > 0 && seatsGot(slot) < slot.seatCount ? ['tag a', T(`বাকি ${slot.seatCount - seatsGot(slot)} সিট`, `${slot.seatCount - seatsGot(slot)} seats left`)] : status[slot.status]}
              portalUrl={portalUrl}
              onMark={(next, coach, seats) => onMark(slot, next, coach, seats)}
              onSeatAssistant={() =>
                go('seat', {
                  train: plan.trainNumber,
                  from: plan.fromStationId,
                  to: plan.toStationId,
                  date: plan.journeyDate,
                  cls: plan.classCode,
                  seats: slot.seatCount - seatsGot(slot) || slot.seatCount,
                  coach: [slot.bookedCoach, slot.targetCoach].find((c) => c && c !== ANY_COACH) ?? undefined,
                })
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}

function SlotCard({
  slot,
  name,
  detail,
  status,
  portalUrl,
  train,
  onMark,
  onTargetCoach,
  onSeatAssistant,
}: {
  slot: GroupBookingSlot;
  name: string;
  detail: string;
  status: [string, string];
  portalUrl: string;
  train: TrainDefinition | undefined;
  onMark: (status: SlotStatus, coach?: string, seats?: string) => void;
  onTargetCoach: (coach: string) => void;
  onSeatAssistant: () => void;
}) {
  const { T } = useUi();
  const [editing, setEditing] = useState(false);
  const [coach, setCoach] = useState('');
  const [seats, setSeats] = useState('');
  const booked = slot.status === 'booked';
  const got = seatsGot(slot);
  const partly = got > 0 && got < slot.seatCount;

  function save(e: FormEvent) {
    e.preventDefault();
    onMark('booked', coach.trim().toUpperCase(), seats.trim());
    setEditing(false);
    setSeats('');
  }

  return (
    <div className="hub">
      <div className="row">
        <div className="gr">
          <h3 className="row">
            {name} <span className={status[0]}>{status[1]}</span>
          </h3>
          <div className="row mu sm">
            {detail}
            <span className="gs" aria-hidden="true">
              {Array.from({ length: slot.seatCount }, (_, i) => (
                <i key={i} className={i < got ? 'd' : ''} />
              ))}
            </span>
          </div>
        </div>
        {!booked && !editing && (
          <div className="slot-c">
            <Pick
              bare
              allowOther
              label={T(`${name} কোন বগিতে`, `Coach for ${name}`)}
              placeholder={T('যেকোনো বগি', 'Any coach')}
              value={slot.targetCoach}
              options={[{ value: ANY_COACH, label: T('যেকোনো বগি', 'Any coach') }, ...coachOptions(train).map((o) => ({ ...o, label: o.value, note: o.label.split(' · ')[1] }))]}
              onChange={onTargetCoach}
            />
          </div>
        )}
      </div>
      {editing ? (
        <form className="net" onSubmit={save}>
          <div className="g2">
            <Inp label={T('যে বগি পেয়েছেন', 'Coach you got')} value={coach} onChange={setCoach} placeholder="GHA" required maxLength={8} />
            <Inp label={T('সিট নম্বর', 'Seat numbers')} value={seats} onChange={setSeats} placeholder="51, 52" autoFocus maxLength={60} />
          </div>
          <div className="g2">
            <button type="button" className="b2" onClick={() => setEditing(false)}>
              {T('বাতিল', 'Cancel')}
            </button>
            <button type="submit" className="b1">
              {T('সেভ করুন', 'Save')}
            </button>
          </div>
        </form>
      ) : (
        <div className="slot-b">
          {partly ? (
            <button type="button" className="b1" onClick={() => {
                setCoach(slot.bookedCoach === ANY_COACH ? '' : (slot.bookedCoach ?? ''));
                setSeats(slot.bookedSeats ?? '');
                setEditing(true);
              }}>
              <Icon name="plus" /> {T('সিট যোগ', 'Add')}
            </button>
          ) : booked ? (
            <button type="button" className="b2" onClick={() => onMark('ready')}>
              <Icon name="refresh" /> {T('খুলুন', 'Reopen')}
            </button>
          ) : (
            <button type="button" className="b1" onClick={() => {
                setCoach(slot.targetCoach === ANY_COACH ? '' : slot.targetCoach);
                setEditing(true);
              }}>
              <Icon name="check" /> {T('বুকড', 'Booked')}
            </button>
          )}
          <a
            className="b2"
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              if (slot.status === 'ready') onMark('searching');
            }}
          >
            <Icon name="external" /> {T('পোর্টাল', 'Portal')}
          </a>
          <button type="button" className="b2" onClick={onSeatAssistant}>
            <Icon name="seat" /> {T('সিট', 'Seats')}
          </button>
        </div>
      )}
    </div>
  );
}
