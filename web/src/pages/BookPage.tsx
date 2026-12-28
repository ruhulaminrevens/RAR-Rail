import { useEffect, useMemo, useState } from 'react';
import { buildOfficialPortalUrl, calculateBookingWindow } from '../../../shared/booking-window';
import { formatFare, STATION_BY_ID } from '../../../shared/br-data';
import { withExtensionSettings } from '../../../shared/extension-link';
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
import { planIds, SLOT_IDS, suggestBackups, suggestTrain, trainsOnRoute, wayFare, type BookStep, type IdPlan } from '../lib/booking';
import { useExampleRun } from '../lib/family-run';
import { className, errorText, seatCoaches, shareOnWhatsApp, stationName, trainLabel, trainName } from '../lib/format';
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

  const trains = useMemo(() => trainsOnRoute(trip.from, trip.to, trip.date), [trip.from, trip.to, trip.date]);
  const best = suggestTrain(trains, trip.cls);
  const chosen = picked === '' ? undefined : (trains.find((t) => t.train.number === picked) ?? best);
  const train = chosen?.train;
  const cls = train && !train.classes.includes(trip.cls) ? train.classes[0] : trip.cls;
  const via = hub && train?.stops.some((s) => s.stationId === hub && s.seq > chosen!.leg.from.seq && s.seq < chosen!.leg.to.seq) ? hub : null;
  const backups = ownBackups ?? ([...suggestBackups(trains, chosen, cls), '', ''].slice(0, 2) as [string, string]);

  const stops = [trip.from, ...(via ? [via] : []), trip.to];
  const codes = train ? seatCoaches(train).filter((c) => c.classCode === cls).map((c) => c.code) : [];
  const wanted = prefs.coach !== 'auto' ? prefs.coach : prefs.coachFirst.split(',')[0].trim();
  const ids = planIds(trip.seats, stops.length - 1, codes, wanted).map((id) => ({ ...id, coach: codes.includes(ownCoach[id.index]) ? ownCoach[id.index] : id.coach }));
  const shares = ids.map((i) => i.seats);
  const coach = wanted || ids[0]?.coach || codes[0] || 'KA';
  const run = useExampleRun(
    shares,
    ids.map((id) => id.coach || coach),
  );

  const fare = train ? wayFare(train, stops, cls) : null;
  const total = formatFare(fare && { ...fare, amount: fare.amount * trip.seats });
  const zone = (chosen ?? trains[0])?.train.zone ?? STATION_BY_ID[trip.to].zone;
  const opening = calculateBookingWindow(trip.date, zone, new Date(), trip.rule);
  const opensDhaka = new Date(Date.parse(opening.opensAtIso) + DHAKA_MS).toISOString();
  const release = { date: opensDhaka.slice(0, 10), time: opensDhaka.slice(11, 16) };
  const watch = watches.find((w) => w.journeyDate === trip.date && w.fromStationId === trip.from && w.toStationId === trip.to && (!train || w.trainNumber === train.number));
  const portalUrl = buildOfficialPortalUrl(STATION_BY_ID[trip.from], STATION_BY_ID[trip.to], trip.date, cls);

  const stage = run.ids.some((r) => r.stage === 'searching') ? 'searching' : run.ids.every((r) => r.stage === 'paid') ? 'paid' : run.ids.some((r) => r.stage === 'held' || r.stage === 'paid') ? 'held' : run.ids[0].stage;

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

  /** The same settings the extension reads today, for one ID and the first part of the way. */
  const linkFor = (id: IdPlan) =>
    withExtensionSettings(buildOfficialPortalUrl(STATION_BY_ID[stops[0]], STATION_BY_ID[stops[1]], trip.date, cls), {
      train: train?.number ?? '',
      slot: SLOT_IDS[slot] ?? '06-12',
      backups: via ? [] : backups.filter(Boolean).map((b) => b.split(' ') as [string, string]),
      count: id.seats,
      min: prefs.minSeats === 'exact' ? id.seats : Math.min(id.seats, Number(prefs.minSeats)),
      comfort: prefs.comfort,
      sameRows: prefs.comfort === 'strict',
      flex: prefs.comfort === 'flexible',
      coach: prefs.coach,
      first: ownCoach[id.index] || prefs.coachFirst || id.coach,
      skip: prefs.coachSkip,
      xtr: prefs.xtr,
      release: opening.isOpenNow ? null : prefs.releaseDate ? { date: prefs.releaseDate, time: prefs.releaseTime } : release,
      retry: prefs.retry,
      every: Number(prefs.retryEvery),
      limit: Number(prefs.retryLimit),
      sound: prefs.sound,
      pairs: id.seats === 4,
      lane: ids.length > 1 ? [id.index % 4, Math.min(4, ids.length)] : null,
    });

  const copyLink = (id: IdPlan) =>
    (navigator.clipboard?.writeText(linkFor(id)) ?? Promise.reject(new Error('no clipboard'))).then(
      () => say(T(`ID ${id.index + 1}-এর link copy হয়েছে। ওই সদস্যের Chrome window-তে paste করুন।`, `Link of ID ${id.index + 1} copied. Paste it in that member's Chrome window.`)),
      () => say(T('Copy করা যায়নি।', 'Could not copy.')),
    );

  const shareLink = (id: IdPlan) =>
    shareOnWhatsApp(
      [
        ...(title.trim() ? [title.trim()] : []),
        `${names[id.index] || `ID ${id.index + 1}`}: ${T(`${id.seats} সিট`, `${id.seats} seats`)}`,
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
  const canRun = trains.length > 0 && !opening.isPastJourney && (!chosen || chosen.runs);

  const action =
    step === 'way' ? (
      <button type="button" className="cta" disabled={!canRun} onClick={() => show('run')}>
        {canRun ? T('পরের ধাপ: Run', 'Next: Run') : T('এই দিনে চলে না, অন্য ট্রেন বাছুন', 'Does not run that day')}
      </button>
    ) : step === 'run' ? (
      stage === 'held' || stage === 'paid' ? (
        <button type="button" className="cta" onClick={() => show('ticket')}>
          {T('পরের ধাপ: টিকিট', 'Next: Tickets')}
        </button>
      ) : stage === 'searching' ? (
        <button type="button" className="cta stop" onClick={run.stop}>
          <Icon name="stop" size={18} /> {T('সব থামান', 'Stop all')}
        </button>
      ) : stage === 'armed' ? (
        <>
          <button type="button" className="cta" onClick={run.start}>
            <Icon name="play" size={18} /> {T('নমুনা: সময় হলে কী হয়', 'Example: when the time comes')}
          </button>
          <button type="button" className="b3" onClick={run.stop}>
            {T('Run বাতিল', 'Cancel the run')}
          </button>
        </>
      ) : (
        <button type="button" className="cta" onClick={opening.isOpenNow ? run.start : run.arm}>
          <Icon name={opening.isOpenNow ? 'play' : 'timer'} size={18} />
          {opening.isOpenNow ? T(`${ids.length}টি ID এখনই Run`, `Run ${ids.length} IDs now`) : T(`${opening.opensAtDhakaLabel.split(' · ')[1]}-এ Run ঠিক রাখুন`, `Set the run for ${opening.opensAtDhakaLabel.split(' · ')[1]}`)}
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
                onCoach={(i, code) => setOwnCoach((prev) => ({ ...prev, [i]: code }))}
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
              <TicketStep key={shares.join()} plans={ids} names={names} run={run} train={train ?? trains[0].train} cls={cls} stops={stops} fare={fare?.amount ?? 0} onSaved={() => go('vault')} />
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
