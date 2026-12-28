import { useEffect, useState, type FormEvent } from 'react';
import { addDaysToIsoDate, buildOfficialPortalUrl, getDhakaTodayIso } from '../../../shared/booking-window';
import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { buildDefaultGroupSlots, isValidTrainRoute, MAX_GROUP_SEATS, splitGroupSeats } from '../../../shared/planner';
import type { GroupBookingPlan, GroupBookingSlot, SeatClassCode } from '../../../shared/types';
import { Inp, Sel } from '../components/fields';
import { Icon } from '../components/Icon';
import { api } from '../lib/api';
import {
  classOptions,
  formatDate,
  pickCoach,
  seatCoaches,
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
  const { lang, T, user, online, say } = useUi();
  const [plans, setPlans] = useState<GroupBookingPlan[]>(() => loadLocalGroupPlans());
  const [title, setTitle] = useState('');
  const [trainNumber, setTrainNumber] = useState('705');
  const train = TRAIN_BY_NUMBER[trainNumber];
  const [fromId, setFromId] = useState('dhaka');
  const [toId, setToId] = useState('santahar');
  const [journeyDate, setJourneyDate] = useState(() => addDaysToIsoDate(getDhakaTodayIso(), 7));
  const [classCode, setClassCode] = useState<SeatClassCode>('SNIGDHA');
  const [totalSeats, setTotalSeats] = useState(5);
  const [targetCoach, setTargetCoach] = useState(() => pickCoach(train, 'CHA', 'SNIGDHA'));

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
    setTargetCoach(pickCoach(next, targetCoach, cls));
  }

  async function createPlan(e: FormEvent) {
    e.preventDefault();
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

  async function markSlot(planId: string, slot: GroupBookingSlot, status: SlotStatus, seats = '') {
    const booked = status === 'booked';
    const patch = { status, bookedCoach: booked ? slot.targetCoach : null, bookedSeats: booked ? seats || null : null };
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
            'এক ID-তে সর্বোচ্চ 4 সিট। তাই বড় পরিবার কয়েকটি ID-তে ভাগ হয়ে একই বগি টার্গেট করে।',
            'One ID can buy 4 seats at most, so a bigger family splits over several IDs and aims for the same coach.',
          )}
        </p>
      </div>

      <div className="cols c2">
        <form className="card" onSubmit={createPlan}>
          <h2>{T('নতুন প্ল্যান', 'New plan')}</h2>
          <Inp
            label={T('ট্রিপের নাম', 'Trip name')}
            value={title}
            maxLength={80}
            onChange={setTitle}
            placeholder={T('ঈদ ফ্যামিলি ট্রিপ', 'Eid family trip')}
          />
          <Sel label={T('ট্রেন', 'Train')} value={trainNumber} options={trainOptions(lang)} onChange={changeTrain} />
          <SeatCount value={totalSeats} onChange={setTotalSeats} />
          <div className="g2">
            <Sel label={T('যাত্রা শুরু', 'From')} value={fromId} options={stopOptions(train, lang)} onChange={setFromId} />
            <Sel label={T('গন্তব্য', 'To')} value={toId} options={stopOptions(train, lang)} onChange={setToId} />
            <Inp className="wide" label={T('তারিখ', 'Date')} type="date" required value={journeyDate} onChange={setJourneyDate} />
            <Sel
              wide
              label={T('শ্রেণি', 'Class')}
              value={classCode}
              options={classOptions(lang, train.classes)}
              onChange={(c) => {
                setClassCode(c as SeatClassCode);
                setTargetCoach(pickCoach(train, '', c));
              }}
            />
          </div>
          <Sel
            label={T('টার্গেট বগি (সবাই একসাথে)', 'Target coach (for everyone)')}
            value={targetCoach}
            options={seatCoaches(train).map((c) => ({ value: c.code, label: `${c.code} · ${c.classCode}` }))}
            onChange={setTargetCoach}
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
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              onDelete={() => void deletePlan(plan.id)}
              onMark={(slot, status, seats) => void markSlot(plan.id, slot, status, seats)}
            />
          ))}
        </div>
      </div>
    </>
  );
}

const QUICK_SIZES = [5, 6, 7, 8, 10, 14, 18];

/** Any group size: step by one, type it, or tap a common size. Shows the split over IDs right away. */
function SeatCount({ value, onChange }: { value: number; onChange: (seats: number) => void }) {
  const { T } = useUi();
  // What is being typed; it may be empty for a moment
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.max(1, Math.min(MAX_GROUP_SEATS, n));
  const split = splitGroupSeats(value);

  function set(seats: number) {
    setDraft(null);
    onChange(clamp(seats));
  }

  return (
    <div className="f">
      <span id="group-seats">{T('মোট কত সিট লাগবে', 'How many seats in total')}</span>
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
      <div className="sizes">
        {QUICK_SIZES.map((n) => (
          <button key={n} type="button" className={n === value ? 'chip on' : 'chip'} aria-pressed={n === value} onClick={() => set(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="note g" role="status">
        <Icon name="users" />
        <div>
          <b>{T(`${split.length}টি ID লাগবে`, `${split.length} ${split.length === 1 ? 'ID' : 'IDs'} needed`)}</b>
          <div>{split.join(' + ')}</div>
        </div>
      </div>
    </div>
  );
}

function PlanCard({
  plan,
  onDelete,
  onMark,
}: {
  plan: GroupBookingPlan;
  onDelete: () => void;
  onMark: (slot: GroupBookingSlot, status: SlotStatus, seats?: string) => void;
}) {
  const { lang, T, go } = useUi();
  const from = STATION_BY_ID[plan.fromStationId];
  const to = STATION_BY_ID[plan.toStationId];
  const portalUrl = from && to ? buildOfficialPortalUrl(from, to, plan.journeyDate, plan.classCode) : '#';
  const booked = plan.slots.filter((s) => s.status === 'booked');
  const bookedSeats = booked.reduce((sum, s) => sum + s.seatCount, 0);
  const slotName = (slot: GroupBookingSlot) => T(`ফ্যামিলি ID ${slot.slotIndex}`, `Family ID ${slot.slotIndex}`);
  const slotSeats = (slot: GroupBookingSlot) => T(`${slot.seatCount} সিট`, `${slot.seatCount} seats`);
  const place = (slot: GroupBookingSlot) => `${slot.bookedCoach ?? slot.targetCoach}${slot.bookedSeats ? ` · ${slot.bookedSeats}` : ''}`;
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
        ...plan.slots.map((s) => `${slotName(s)}: ${slotSeats(s)}, ${T('বগি', 'coach')} ${place(s)} (${status[s.status][1]})`),
        portalUrl,
      ].join('\n'),
    );
  }

  return (
    <section className="card">
      <div className="row tp">
        <div className="gr">
          <h2>{plan.title}</h2>
          <p className="mu sm">
            {trainLabel(plan.trainNumber, lang)} · {stationName(plan.fromStationId, lang)} → {stationName(plan.toStationId, lang)} ·{' '}
            {formatDate(plan.journeyDate)} · {plan.classCode}
          </p>
        </div>
        <button type="button" className="ib" onClick={onDelete} aria-label={T('প্ল্যান মুছুন', 'Delete plan')}>
          <Icon name="trash" />
        </button>
      </div>
      <div className="row">
        <b>{T(`${bookedSeats} / ${plan.totalSeats} সিট নিশ্চিত`, `${bookedSeats} / ${plan.totalSeats} seats booked`)}</b>
        <div className="bar gr">
          <i style={{ width: `${(bookedSeats / plan.totalSeats) * 100}%` }} />
        </div>
      </div>
      {booked.length > 0 && bookedSeats < plan.totalSeats && (
        <div className="note g">
          <Icon name="check" />
          <div>
            {booked.map((s) => `${slotName(s)}: ${place(s)}`).join('; ')}
            {T('। বাকিরা একই বগির পাশের সিট নিন।', '. The others should take seats next to these in the same coach.')}
          </div>
        </div>
      )}
      {plan.slots.map((slot) => (
        <SlotCard
          key={slot.id}
          slot={slot}
          name={slotName(slot)}
          detail={`${slotSeats(slot)} · ${T('বগি', 'coach')} ${place(slot)}`}
          status={status[slot.status]}
          portalUrl={portalUrl}
          onMark={(next, seats) => onMark(slot, next, seats)}
          onSeatAssistant={() =>
            go('seat', {
              train: plan.trainNumber,
              from: plan.fromStationId,
              to: plan.toStationId,
              date: plan.journeyDate,
              cls: plan.classCode,
              seats: slot.seatCount,
              coach: slot.targetCoach,
            })
          }
        />
      ))}
      <button type="button" className="b2" onClick={share}>
        <Icon name="whatsapp" /> {T('সবার ভাগ WhatsApp-এ পাঠান', "Send everyone's part on WhatsApp")}
      </button>
    </section>
  );
}

function SlotCard({
  slot,
  name,
  detail,
  status,
  portalUrl,
  onMark,
  onSeatAssistant,
}: {
  slot: GroupBookingSlot;
  name: string;
  detail: string;
  status: [string, string];
  portalUrl: string;
  onMark: (status: SlotStatus, seats?: string) => void;
  onSeatAssistant: () => void;
}) {
  const { T } = useUi();
  const [editing, setEditing] = useState(false);
  const [seats, setSeats] = useState('');
  const booked = slot.status === 'booked';

  function save(e: FormEvent) {
    e.preventDefault();
    onMark('booked', seats.trim());
    setEditing(false);
    setSeats('');
  }

  return (
    <div className="hub">
      <div className="row sb wr">
        <div>
          <h3>{name}</h3>
          <div className="mu sm">{detail}</div>
        </div>
        <span className={status[0]}>{status[1]}</span>
      </div>
      <div className="gs" aria-hidden="true">
        {Array.from({ length: slot.seatCount }, (_, i) => (
          <i key={i} className={booked ? 'd' : ''} />
        ))}
      </div>
      {editing ? (
        <form className="net" onSubmit={save}>
          <Inp label={T('যে সিট পেয়েছেন', 'Seats you got')} value={seats} onChange={setSeats} placeholder="51, 52, 53, 54" autoFocus maxLength={60} />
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
        <div className="bt">
          {booked ? (
            <button type="button" className="b2" onClick={() => onMark('ready')}>
              <Icon name="refresh" /> {T('আবার খুলুন', 'Reopen')}
            </button>
          ) : (
            <button type="button" className="b1" onClick={() => setEditing(true)}>
              <Icon name="check" /> {T('বুকড মার্ক করুন', 'Mark as booked')}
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
