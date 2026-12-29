import { useEffect, useMemo, useState } from 'react';
import { MAX_IDS_AT_ONCE } from '../../../shared/family-launch';
import { canRun as canStart, MAX_WAIT_MS } from '../../../shared/run-windows';
import { buildOfficialPortalUrl, calculateBookingWindow } from '../../../shared/booking-window';
import { formatClock } from '../../../shared/clock';
import { formatFare, STATION_BY_ID } from '../../../shared/br-data';
import { withExtensionSettings, type ExtensionSettings } from '../../../shared/extension-link';
import type { GroupBookingPlan, SeatClassCode, TripWatch } from '../../../shared/types';
import { JourneyBar } from '../components/book/JourneyBar';
import { Pass } from '../components/book/Pass';
import { RunStep } from '../components/book/RunStep';
import { SavedTrips } from '../components/book/SavedTrips';
import { SeatRules } from '../components/book/SeatRules';
import { StepLine } from '../components/book/StepLine';
import { TicketStep } from '../components/book/TicketStep';
import { TrainStep } from '../components/book/TrainStep';
import { countsFromExtension, type SeatBook } from '../components/book/Ways';
import { Icon } from '../components/Icon';
import { api } from '../lib/api';
import { peoplePerId, planIds, SLOT_IDS, suggestBackups, suggestTrain, trainsOnRoute, wayFare, type BookStep, type IdPlan } from '../lib/booking';
import { familyStage, findPlan, ownName } from '../lib/family-run';
import { openFloating } from '../lib/run-windows';
import { useFamilyRun } from '../lib/use-family-run';
import { className, errorText, formatDate, seatCoaches, shareOnWhatsApp, stationName, trainLabel, trainName } from '../lib/format';
import { glide } from '../lib/motion';
import { loadSeatPrefs, saveSeatPrefs, type SeatPrefs } from '../lib/seat-prefs';
import { loadLocalGroupPlans, loadSeatCounts, saveLocalGroupPlans } from '../lib/storage';
import { useUi, type Jump } from '../lib/ui';

const DHAKA_MS = 6 * 60 * 60 * 1000;

/** One booking from start to finish: the journey, the train and way, the run, the tickets. */
export function BookPage({ jump }: { jump: Jump }) {
  const { lang, T, trip, setTrip, online, say, go } = useUi();
  const [step, setStep] = useState<BookStep>(jump.spot === 'run' || jump.spot === 'rules' ? 'run' : 'way');
  const [prefs, setPrefs] = useState<SeatPrefs>(loadSeatPrefs);
  const [slot, setSlot] = useState('');
  // null: the app's suggestion; '' : any train; otherwise what the person tapped
  const [picked, setPicked] = useState<string | null>(jump.train ?? null);
  const [hub, setHub] = useState<string | null>(null);
  const [ownBackups, setOwnBackups] = useState<[string, string] | null>(null);
  const [book, setBook] = useState<SeatBook>(() => countsFromExtension(loadSeatCounts()));
  const [names, setNames] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [floating, setFloating] = useState<Window | null>(null);
  useEffect(() => () => floating?.close(), [floating]);
  const [title, setTitle] = useState('');
  // Coaches chosen for single IDs; the others follow the seat rules
  const [ownCoach, setOwnCoach] = useState<Record<number, string>>({});
  const [rules, setRules] = useState(jump.spot === 'rules');
  const [plans, setPlans] = useState<GroupBookingPlan[]>(loadLocalGroupPlans);
  const [watches, setWatches] = useState<TripWatch[]>([]);

  useEffect(() => {
    if (!jump.from || !jump.to) return;
    setTrip({ from: jump.from, to: jump.to, date: jump.date ?? trip.date, cls: jump.cls ?? trip.cls, seats: jump.seats ?? trip.seats });
    // Only when the page opens; later changes belong to the person
  }, []);
  useEffect(() => saveSeatPrefs(prefs), [prefs]);
  useEffect(() => saveLocalGroupPlans(plans), [plans]);
  useEffect(() => {
    if (!online) return;
    void Promise.allSettled([api.getGroupPlans().then((r) => setPlans(r.plans)), api.getWatches().then((r) => setWatches(r.watches))]);
  }, [online]);

  // Today's trains drop out one by one as they leave
  const minute = Math.floor(Date.now() / 60_000);
  const trains = useMemo(() => trainsOnRoute(trip.from, trip.to, trip.date, new Date(minute * 60_000)), [trip.from, trip.to, trip.date, minute]);
  const best = suggestTrain(trains, trip.cls);
  const chosen = picked === '' ? undefined : (trains.find((t) => t.train.number === picked) ?? best);
  const train = chosen?.train;
  const cls = train && !train.classes.includes(trip.cls) ? train.classes[0] : trip.cls;
  const via = hub && train?.stops.some((s) => s.stationId === hub && s.seq > chosen!.leg.from.seq && s.seq < chosen!.leg.to.seq) ? hub : null;
  const backups = ownBackups ?? ([...suggestBackups(trains, chosen, cls), '', ''].slice(0, 2) as [string, string]);

  const stops = [trip.from, ...(via ? [via] : []), trip.to];
  const codes = train ? seatCoaches(train).filter((c) => c.classCode === cls).map((c) => c.code) : [];
  // A saved booking keeps the way its people were shared out
  const broken = via !== null;
  const saved = train && findPlan(plans, { train: train.number, from: stops[0], to: stops[1], date: trip.date, cls, shares: broken ? peoplePerId(trip.seats, 2) : trip.seats });
  const shares = saved?.slots.map((s) => s.seatCount) ?? peoplePerId(trip.seats, stops.length - 1);
  // The rest of the family starts next to seats that are bought already
  const near = saved?.slots.find((s) => s.status === 'booked' && s.bookedCoach && codes.includes(s.bookedCoach))?.bookedCoach ?? '';
  const wanted = prefs.coach !== 'auto' ? prefs.coach : prefs.coachFirst.split(',')[0].trim() || near;
  const ids = planIds(shares, codes, wanted, shares.map((_, i) => ownCoach[i] ?? saved?.slots[i].targetCoach));
  const coach = wanted || ids[0]?.coach || codes[0] || '';
  const run = useFamilyRun({ train, stops, date: trip.date, cls, ids, names, title, plans, setPlans, online, watch: step !== 'way' });

  const fare = train ? wayFare(train, stops, cls) : null;
  const total = formatFare(fare && { ...fare, amount: fare.amount * trip.seats });
  const zone = (chosen ?? trains[0])?.train.zone ?? STATION_BY_ID[trip.to].zone;
  const opening = calculateBookingWindow(trip.date, zone, new Date(), trip.rule);
  const opensDhaka = new Date(Date.parse(opening.opensAtIso) + DHAKA_MS).toISOString();
  const release = { date: opensDhaka.slice(0, 10), time: opensDhaka.slice(11, 16) };
  const watch = watches.find((w) => w.journeyDate === trip.date && w.fromStationId === trip.from && w.toStationId === trip.to && (!train || w.trainNumber === train.number));
  const portalUrl = buildOfficialPortalUrl(STATION_BY_ID[trip.from], STATION_BY_ID[trip.to], trip.date, cls);

  // When a Run set now starts: at the sale, or at the time written in the seat rules
  const startAt = prefs.releaseDate ? Date.parse(`${prefs.releaseDate}T${prefs.releaseTime}:00+06:00`) : Date.parse(opening.opensAtIso);
  const waits = startAt > Date.now();
  const tooEarly = startAt - Date.now() > MAX_WAIT_MS;
  const startDhaka = new Date(startAt + DHAKA_MS).toISOString();
  const startsAt = formatClock(startDhaka.slice(11, 16));
  const stage = familyStage(run.runs);
  const runnable = run.runs.flatMap((r, i) => (r.stage !== 'paid' && canStart(r.status) ? [i] : [])).slice(0, MAX_IDS_AT_ONCE);

  const order: BookStep[] = ['way', 'run', 'ticket'];
  const show = (next: BookStep) => glide(order.indexOf(next) < order.indexOf(step) ? 'back' : 'next', () => setStep(next));
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  function pick(number: string, nextCls?: SeatClassCode) {
    setPicked(number);
    setHub(null);
    if (nextCls) setTrip({ cls: nextCls });
  }

  async function toggleWatch() {
    const target = train ?? trains[0]?.train;
    if (!online || !target) {
      say(online ? T('এই পথে ট্রেন নেই।', 'No train on this route.') : T('এলার্টের জন্য ইন্টারনেট আর login লাগবে।', 'Alerts need the internet and a signed-in account.'));
      return;
    }
    try {
      if (watch) {
        await api.deleteWatch(watch.id);
        setWatches((prev) => prev.filter((w) => w.id !== watch.id));
      } else {
        const res = await api.createWatch({ trainNumber: target.number, fromStationId: trip.from, toStationId: trip.to, journeyDate: trip.date, classCode: cls, qty: Math.min(4, trip.seats), notifyTelegram: true });
        setWatches((prev) => [res.watch, ...prev]);
      }
    } catch (err) {
      say(errorText(err, T));
    }
  }

  /** What the extension of one ID does, the same by link and by Run. */
  const settingsFor = (id: IdPlan, lane: ExtensionSettings['lane']): ExtensionSettings => {
    const { want } = run.runs[id.index];
    const count = want || id.seats;
    return {
      train: train?.number ?? '',
      slot: SLOT_IDS[slot] ?? '06-12',
      backups: via ? [] : backups.filter(Boolean).map((b) => b.split(' ') as [string, string]),
      count,
      min: prefs.minSeats === 'all' ? count : prefs.minSeats === 'pairs' ? (count === 4 ? 2 : count) : Math.min(count, Number(prefs.minSeats)),
      comfort: prefs.comfort,
      sameRows: prefs.comfort === 'strict',
      flex: prefs.comfort === 'flexible',
      coach: prefs.coach,
      first: ownCoach[id.index] || !prefs.coachFirst ? id.first.join(', ') : prefs.coachFirst,
      skip: prefs.coachSkip,
      xtr: prefs.xtr,
      release: waits ? { date: startDhaka.slice(0, 10), time: startDhaka.slice(11, 16) } : null,
      retry: prefs.retry,
      every: Number(prefs.retryEvery),
      limit: Number(prefs.retryLimit),
      sound: prefs.sound,
      pairs: count === 4,
      lane,
    };
  };
  const portalOf = (leg: number) => buildOfficialPortalUrl(STATION_BY_ID[stops[leg]], STATION_BY_ID[stops[leg + 1]], trip.date, cls);
  const linkFor = (id: IdPlan) =>
    withExtensionSettings(portalOf(run.runs[id.index].leg), settingsFor(id, ids.length > 1 ? [id.index % MAX_IDS_AT_ONCE, Math.min(MAX_IDS_AT_ONCE, ids.length)] : null));

  async function start(chosen: number[]) {
    setSending(true);
    // Has to come first: the browser opens the small window only as the direct answer to a click
    const small = floating ?? (await openFloating(110 + ids.length * 74));
    if (small && small !== floating) {
      small.addEventListener('pagehide', () => setFloating(null));
      setFloating(small);
    }
    try {
      await run.start(
        chosen,
        (_, leg) => ({ from: STATION_BY_ID[stops[leg]].portalName, to: STATION_BY_ID[stops[leg + 1]].portalName, date: trip.date, className: cls }),
        (i, lane) => settingsFor(ids[i], lane),
        waits ? startAt : null,
      );
    } catch {
      say(T('Run পাঠানো যায়নি। Internet দেখে আবার চাপুন।', 'The Run was not sent. Check the internet and press again.'));
    }
    setSending(false);
  }

  const stop = () => void run.stop().catch(() => say(T('Stop পাঠানো যায়নি। Railway window-তে Stop চাপুন।', 'Stop was not sent. Press Stop in the railway window.')));

  async function linkWindow(i: number) {
    try {
      await navigator.clipboard.writeText(`${portalOf(0)}#rarlink=${await run.link(i)}`);
      say(T(`Link copy হয়েছে। ID ${i + 1}-এর Chrome window-তে paste করে “যুক্ত করুন” চাপুন।`, `Link copied. Paste it in the Chrome window of ID ${i + 1} and press যুক্ত করুন there.`));
    } catch {
      say(T('Link তৈরি বা copy করা যায়নি। আবার চাপুন।', 'The link could not be made or copied. Try again.'));
    }
  }

  async function savePlan() {
    setSending(true);
    await run.savePlans();
    setSending(false);
    say(T('প্ল্যান সেভ হয়েছে। প্রথম page-এর নিচে পাবেন।', 'The plan is saved. It is at the bottom of the first page.'));
  }

  const copyLink = (id: IdPlan) =>
    (navigator.clipboard?.writeText(linkFor(id)) ?? Promise.reject(new Error('no clipboard'))).then(
      () => say(T(`ID ${id.index + 1}-এর link copy হয়েছে। ওই সদস্যের Chrome window-তে paste করুন।`, `Link of ID ${id.index + 1} copied. Paste it in that member's Chrome window.`)),
      () => say(T('Copy করা যায়নি।', 'Could not copy.')),
    );

  const shareLink = (id: IdPlan) =>
    shareOnWhatsApp(
      [
        ...(title.trim() ? [title.trim()] : []),
        `${names[id.index] || ownName(run.slots[id.index]) || `ID ${id.index + 1}`}: ${T(`${id.seats} সিট`, `${id.seats} seats`)}`,
        `${train ? trainLabel(train.number, lang) : T('যেকোনো ট্রেন', 'Any train')}, ${className(cls, lang)}`,
        `${T('টিকিট খুলবে', 'Tickets open')}: ${opening.opensAtDhakaLabel}`,
        linkFor(id),
      ].join('\n'),
    );

  const steps: Array<[BookStep, string, string]> = [
    ['way', T('ট্রেন', 'Train'), train ? trainName(train, lang) : T('যেকোনো ট্রেন', 'Any train')],
    ['run', 'Run', T(`${ids.length}টি ID`, `${ids.length} ${ids.length === 1 ? 'ID' : 'IDs'}`)],
    ['ticket', T('টিকিট', 'Tickets'), T('মিলিয়ে সেভ', 'Check and save')],
  ];
  const at = steps.findIndex(([key]) => key === step);
  // The train at the top of the page moves as the booking does
  const speed = step === 'way' ? 1 : step === 'ticket' || stage === 'held' || stage === 'paid' ? 0 : stage === 'searching' ? 3.2 : 0.35;
  // Run can be set from a day before the sale
  const startDay = formatDate(new Date(startAt - MAX_WAIT_MS + DHAKA_MS).toISOString().slice(0, 10));
  const canRun = trains.some((t) => t.runs) && !opening.isPastJourney && (!chosen || chosen.runs);

  const action =
    step === 'way' ? (
      <button type="button" className="cta" disabled={!canRun} onClick={() => show('run')}>
        {canRun ? T('পরের ধাপ: Run', 'Next: Run') : trains.some((t) => t.left) && !trains.some((t) => t.runs) ? T('আজ আর ট্রেন নেই', 'No more trains today') : chosen?.left ? T('ট্রেনটি ছেড়ে গেছে', 'This train has left') : T('এই দিনে চলে না, অন্য ট্রেন বাছুন', 'Does not run that day')}
      </button>
    ) : step === 'run' ? (
      stage === 'searching' || stage === 'armed' ? (
        <button type="button" className="cta stop" onClick={stop}>
          <Icon name="stop" size={18} /> {stage === 'armed' ? T('Run বাতিল', 'Cancel the Run') : T('সব থামান', 'Stop all')}
        </button>
      ) : stage === 'paid' || (stage === 'held' && !runnable.length) ? (
        <button type="button" className="cta" onClick={() => show('ticket')}>
          {T('পরের ধাপ: টিকিট', 'Next: Tickets')}
        </button>
      ) : tooEarly && !run.saved && train ? (
        <button type="button" className="cta" disabled={sending} onClick={() => void savePlan()}>
          <Icon name="check" size={18} /> {T('প্ল্যান সেভ করুন', 'Save the plan')}
        </button>
      ) : (
        <button type="button" className="cta" disabled={!runnable.length || sending || tooEarly || !online} onClick={() => void start(runnable)}>
          <Icon name={waits ? 'timer' : 'play'} size={18} />
          {tooEarly
            ? T(`Run ${startDay} থেকে`, `Run from ${startDay}`)
            : !runnable.length
              ? run.runs.some((r) => r.status === 'offline')
                ? T('PC-তে window খুলুন', 'Open a window on the PC')
                : T('আগে window যুক্ত করুন', 'Link a window first')
              : waits
                ? T(`${startsAt}-এ Run`, `Run at ${startsAt}`)
                : T(`${runnable.length}টি ID-তে Run`, `Run ${runnable.length} ${runnable.length === 1 ? 'ID' : 'IDs'}`)}
        </button>
      )
    ) : (
      <button type="button" className="b2 wide" onClick={() => show('run')}>
        {T('Run-এ ফিরুন', 'Back to Run')}
      </button>
    );

  return (
    <>
      <JourneyBar folded={step !== 'way'} speed={speed} />
      <div className="flow">
        <StepLine steps={steps} at={at} open={canRun} onPick={show} />

        <div className="bk-g">
          <div className="bk-m">
            {step === 'way' && (
              <TrainStep
                trains={trains}
                train={picked === '' ? '' : (train?.number ?? '')}
                best={best?.train.number ?? ''}
                slot={slot}
                hub={via}
                backups={backups}
                book={book}
                onPick={pick}
                onSlot={setSlot}
                onHub={setHub}
                onBackup={(i, value) => setOwnBackups(i === 0 ? [value, backups[1]] : [backups[0], value])}
                onCounts={setBook}
              />
            )}
            {step === 'run' && (
              <RunStep
                plans={ids}
                names={names}
                run={run}
                coach={coach}
                coaches={codes}
                title={title}
                onTitle={setTitle}
                onCoach={(i, code) => {
                  setOwnCoach((prev) => ({ ...prev, [i]: code }));
                  run.changeId(i, { targetCoach: code });
                }}
                startsAt={startsAt}
                floating={floating}
                onLink={(i) => void linkWindow(i)}
                onAgain={(i) => void start([i])}
                onStop={stop}
                legs={stops.slice(1).map((to, i) => `${stationName(stops[i], lang)} → ${stationName(to, lang)}`)}
                prefs={prefs}
                portalUrl={portalUrl}
                onName={(i, name) => setNames((prev) => Object.assign([...prev], { [i]: name }))}
                onRules={() => setRules(true)}
                onCopy={(id) => void copyLink(id)}
                onShare={shareLink}
              />
            )}
            {step === 'ticket' && (train ?? trains[0]) && (
              <TicketStep key={shares.join()} plans={ids} names={ids.map((_, i) => names[i] || ownName(run.slots[i]))} runs={run.runs} train={train ?? trains[0].train} cls={cls} stops={stops} fare={fare?.amount ?? 0} onSaved={() => go('vault')} />
            )}
          </div>
          <Pass item={chosen} zone={zone} cls={cls} hub={via} shares={shares} total={total} bought={step === 'ticket'} watched={Boolean(watch)} onWatch={() => void toggleWatch()}>
            {action}
          </Pass>
        </div>

        {step === 'way' && (
          <SavedTrips
            plans={plans}
            watches={watches}
            onOpen={(patch, number) => {
              setTrip(patch);
              setPicked(number);
              setHub(null);
              setOwnBackups(null);
              window.scrollTo(0, 0);
            }}
            onDeletePlan={(id) => {
              setPlans((prev) => prev.filter((p) => p.id !== id));
              if (online) api.deleteGroupPlan(id).catch(() => {});
            }}
            onDeleteWatch={(id) => {
              api.deleteWatch(id).then(
                () => setWatches((prev) => prev.filter((w) => w.id !== id)),
                (err) => say(errorText(err, T)),
              );
            }}
          />
        )}
      </div>

      <div className="bk-bar">
        <span className="gr">
          <b>{total}</b>
          <span className="mu sm">{train ? trainName(train, lang) : T('যেকোনো ট্রেন', 'Any train')}</span>
        </span>
        <div>{action}</div>
      </div>

      {rules && <SeatRules prefs={prefs} train={train} release={release} onChange={(patch) => setPrefs((prev) => ({ ...prev, ...patch }))} onClose={() => setRules(false)} />}
    </>
  );
}
