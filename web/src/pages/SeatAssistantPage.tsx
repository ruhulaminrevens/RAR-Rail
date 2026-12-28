import { useEffect, useMemo, useRef, useState } from 'react';
import { buildOfficialPortalUrl, calculateBookingWindow } from '../../../shared/booking-window';
import { findTrainsBetween, STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { withExtensionSettings } from '../../../shared/extension-link';
import type { SeatClassCode } from '../../../shared/types';
import { Inp, Seg, Sel, Tgl } from '../components/fields';
import { Icon } from '../components/Icon';
import { Pick } from '../components/Pick';
import { classOptions, coachOptions, formatDate, seatCoaches, stationName, trainLabel, trainName, type Option } from '../lib/format';
import { loadSeatPrefs, sampleSeats, saveSeatPrefs, seatNumber, type SeatPrefs } from '../lib/seat-prefs';
import { useUi, type Jump } from '../lib/ui';

const SLOTS = ['12am–6am', '6am–12pm', '12pm–6pm', '6pm–12am'];
const SLOT_IDS = ['00-06', '06-12', '12-18', '18-24'] as const;
const SEAT_ROWS = 5;
const SEAT_COLUMNS = 12;
const STEP_MS = 700;

export function SeatAssistantPage({ jump }: { jump: Jump }) {
  const { lang, T, trip, setTrip, say, go } = useUi();
  const [prefs, setPrefs] = useState<SeatPrefs>(() => {
    const saved = loadSeatPrefs();
    return {
      ...saved,
      ...(jump.train ? { train: jump.train } : {}),
      ...(jump.coach ? { coachFirst: jump.coach } : {}),
    };
  });
  const set = (patch: Partial<SeatPrefs>) => setPrefs((prev) => ({ ...prev, ...patch }));

  // Another page can hand over a different journey, for example one group slot
  useEffect(() => {
    if (jump.from && jump.to) {
      setTrip({
        from: jump.from,
        to: jump.to,
        date: jump.date ?? trip.date,
        cls: jump.cls ?? trip.cls,
        seats: jump.seats ?? trip.seats,
      });
    }
    // Only once, when the page opens; later changes belong to the person.
  }, []);

  useEffect(() => saveSeatPrefs(prefs), [prefs]);

  const trains = useMemo(() => findTrainsBetween(trip.from, trip.to), [trip.from, trip.to]);
  const train = trains.find((t) => t.number === prefs.train) ?? null;
  const zone = (train ?? trains[0])?.zone ?? STATION_BY_ID[trip.to].zone;
  const opening = calculateBookingWindow(trip.date, zone, new Date(), trip.rule);
  const openingDhaka = new Date(Date.parse(opening.opensAtIso) + 6 * 60 * 60 * 1000).toISOString();
  const releaseDate = prefs.releaseDate || openingDhaka.slice(0, 10);

  const coaches = seatCoaches(train ?? trains[0] ?? TRAIN_BY_NUMBER['705']);
  const coach = prefs.coach || 'auto';
  const shownCoach =
    coach !== 'auto'
      ? coach
      : prefs.coachFirst.split(',')[0].trim().toUpperCase() ||
        (coaches.find((c) => c.classCode === trip.cls) ?? coaches[0]).code;

  // The example run
  const [step, setStep] = useState(-1);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearInterval(timer.current), []);
  const stepNames = [
    T('ট্রেন', 'Train'),
    'Class',
    T('ম্যাপ', 'Map'),
    T('বগি', 'Coach'),
    T('সিট', 'Seats'),
    'Continue',
    T('আপনি', 'You'),
  ];
  const lastStep = stepNames.length - 1;
  const picked = sampleSeats(trip.seats, prefs.pair);
  const showPicked = step < 0 || step > 4;
  const seatList = picked
    .map(seatNumber)
    .sort((a, b) => a - b)
    .join(', ');

  function stopSample() {
    window.clearInterval(timer.current);
    setStep(-1);
  }

  function runSample() {
    window.clearInterval(timer.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStep(lastStep);
      return;
    }
    setStep(0);
    timer.current = window.setInterval(() => {
      setStep((prev) => {
        if (prev + 1 >= lastStep) window.clearInterval(timer.current);
        return Math.min(lastStep, prev + 1);
      });
    }, STEP_MS);
  }

  const backups: Option[] = [
    { value: '', label: T('নেই', 'None') },
    ...trains.flatMap((t) =>
      t.classes.map((c) => ({ value: `${t.number} ${c}`, label: `${t.number} ${trainName(t, lang)} · ${c}` })),
    ),
  ];
  const minOptions: Option[] = [
    { value: 'exact', label: T('নেবে না, পুরো সংখ্যাই লাগবে', 'No, all seats are needed') },
    ...(trip.seats > 3 ? [{ value: '3', label: T('কমপক্ষে 3টি', 'At least 3') }] : []),
    ...(trip.seats > 2 ? [{ value: '2', label: T('কমপক্ষে 2টি', 'At least 2') }] : []),
  ];
  const minSeats = minOptions.some((o) => o.value === prefs.minSeats) ? prefs.minSeats : 'exact';
  const pairOptions: Option[] = [
    { value: 'prefer', label: T('পাশাপাশি আগে, না পেলে আলাদা', 'Together first, otherwise separate') },
    { value: 'together', label: T('পাশাপাশি লাগবেই', 'Must be together') },
    { value: 'separate', label: T('শুধু আলাদা দুটি', 'Only two separate seats') },
  ];
  const portalUrl = buildOfficialPortalUrl(STATION_BY_ID[trip.from], STATION_BY_ID[trip.to], trip.date, trip.cls);
  const nameOf = (options: Option[], value: string) => options.find((o) => o.value === value)?.label ?? value;
  const yesNo = (on: boolean) => (on ? 'ON' : 'OFF');

  function settingsText(): string {
    return [
      `RAR Rail · ${stationName(trip.from, lang)} → ${stationName(trip.to, lang)} · ${formatDate(trip.date)}`,
      `${T('ট্রেন', 'Train')}: ${train ? trainLabel(train.number, lang) : `Auto (${prefs.slot})`} · Class: ${trip.cls} · ${T('সিট', 'Seats')}: ${trip.seats}`,
      `${T('কম সিট পাওয়া গেলে', 'Fewer seats')}: ${nameOf(minOptions, minSeats)}`,
      `Backup: ${prefs.backup1 || '–'} / ${prefs.backup2 || '–'}`,
      `${T('বগি', 'Coach')}: ${coach === 'auto' ? 'Auto' : coach} · ${T('আগে', 'First')}: ${prefs.coachFirst || '–'} · ${T('বাদ', 'Skip')}: ${prefs.coachSkip || '–'}`,
      `${T('শুধু একই বা পাশের সারি', 'Same or next row only')}: ${yesNo(prefs.sameRows)} · ${T('সম্ভাবনা বাড়ান', 'More chances')}: ${yesNo(prefs.flexSeats)} · XTR: ${yesNo(prefs.xtr)}`,
      `Arm: ${releaseDate} ${prefs.releaseTime}`,
      `Auto Retry: ${prefs.retry ? `${prefs.retryEvery}s / ${prefs.retryLimit === '0' ? 'Stop' : `${prefs.retryLimit} min`}` : 'OFF'} · ${T('শব্দ', 'Sound')}: ${yesNo(prefs.sound)}`,
      `Assist 7.2: Comfort ${prefs.comfort}${trip.seats === 2 ? ` · ${nameOf(pairOptions, prefs.pair)}` : ''} · ${T('সব বগি তুলনা', 'Compare coaches')}: ${yesNo(prefs.scanCoaches)}`,
    ].join('\n');
  }

  const extensionUrl = () =>
    withExtensionSettings(portalUrl, {
      train: train?.number ?? '',
      slot: SLOT_IDS[SLOTS.indexOf(prefs.slot)] ?? '06-12',
      backups: [prefs.backup1, prefs.backup2].filter(Boolean).map((b) => b.split(' ') as [string, string]),
      count: trip.seats,
      min: minSeats === 'exact' ? trip.seats : Number(minSeats),
      comfort: prefs.comfort,
      pair: prefs.pair === 'prefer' ? 'prefer_together' : prefs.pair,
      sameRows: prefs.sameRows,
      flex: prefs.flexSeats,
      coach,
      first: prefs.coachFirst,
      skip: prefs.coachSkip,
      scan: prefs.scanCoaches,
      xtr: prefs.xtr,
      release: { date: releaseDate, time: prefs.releaseTime },
      retry: prefs.retry,
      every: Number(prefs.retryEvery),
      limit: Number(prefs.retryLimit),
      sound: prefs.sound,
    });

  function openWithSettings() {
    window.open(extensionUrl(), '_blank', 'noopener,noreferrer');
    say(T('Settings সহ পোর্টাল খুলেছে। Extension-এর panel-এ মিলিয়ে দেখে Run বা Arm দিন।', 'The portal opened with your settings. Check them in the extension panel, then press Run or Arm.'));
  }

  function copySettings() {
    const copied = navigator.clipboard?.writeText(settingsText()) ?? Promise.reject(new Error('no clipboard'));
    copied.then(
      () => say(T('Settings copy হয়েছে।', 'Settings copied.')),
      () => say(T('Copy করা যায়নি।', 'Could not copy.')),
    );
  }

  return (
    <>
      <div className="ph">
        <h1>{T('সিট সহকারী', 'Seat assistant')}</h1>
        <p className="mu">
          {T(
            'আপনার দুই extension-এর সব পছন্দ এক জায়গায়। এখানে ঠিক করুন, নিচের button চাপলে extension-এর panel-এ নিজে বসে যাবে।',
            'All choices of both extensions in one place. Set them here; the button below fills them into the extension panel.',
          )}
        </p>
      </div>

      <section className="hero">
        <div className="row sb wr">
          <div>
            <h2>
              {step < 0
                ? T('এভাবে সিট বাছবে', 'How seats are chosen')
                : step >= lastStep
                  ? T('সিট ধরা হয়েছে, এখন আপনার ধাপ', 'Seats held, now it is your turn')
                  : T(`চলছে: ${stepNames[step]}`, `Running: ${stepNames[step]}`)}
            </h2>
            <p className="mu">
              {T(`${trip.seats} সিট, সব এক বগিতে`, `${trip.seats} seats, all in one coach`)}
            </p>
          </div>
          <span className="tag a">{T('নমুনা', 'Example')}</span>
        </div>
        <ol className="fl">
          {stepNames.map((name, i) => (
            <li key={name} className={step < 0 ? '' : i < step ? 'ok' : i === step ? 'nw' : ''}>
              <i />
              {name}
            </li>
          ))}
        </ol>
        <div className="net">
          <div className="row sb sm">
            <b>{T(`বগি ${shownCoach}`, `Coach ${shownCoach}`)}</b>
            <span className="mu">{showPicked ? T(`সিট ${seatList}`, `Seats ${seatList}`) : T('খুঁজছে', 'Searching')}</span>
          </div>
          <div className="seats" role="img" aria-label={T(`নমুনা সিট ম্যাপ, বাছা সিট ${seatList}`, `Example seat map, chosen seats ${seatList}`)}>
            {Array.from({ length: SEAT_ROWS }, (_, row) => [
              ...(row === 2 ? Array.from({ length: SEAT_COLUMNS }, (__, c) => <span key={`aisle-${c}`} className="st ai" />) : []),
              ...Array.from({ length: SEAT_COLUMNS }, (__, column) => {
                const mine = picked.some((s) => s.row === row && s.column === column);
                const free = mine || (row * 7 + column * 5) % 4 === 0;
                return (
                  <span key={`${row}-${column}`} className={`st ${mine && showPicked ? 'pk' : free ? 'fr' : 'bk'}`}>
                    {mine && showPicked ? seatNumber({ row, column }) : ''}
                  </span>
                );
              }),
            ])}
          </div>
          <div className="row wr sm mu">
            <span>{T('হলুদ: বাছা', 'Yellow: chosen')}</span>
            <span>{T('সবুজ: খালি', 'Green: free')}</span>
            <span>{T('ঝাপসা ঘর: বুকড', 'Dim: booked')}</span>
          </div>
        </div>
        <div className="bt">
          <button type="button" className="b1 hb" onClick={runSample}>
            <Icon name="play" /> {T('নমুনা চালান', 'Play')}
          </button>
          <button type="button" className="b2 ho" onClick={stopSample} disabled={step < 0}>
            <Icon name="stop" /> {T('থামান', 'Stop')}
          </button>
        </div>
      </section>

      <div className="cols ch">
        <div className="col">
          <section className="card">
            <div className="row sb tp">
              <div className="gr">
                <h2>{T('যাত্রা', 'Journey')}</h2>
                <p>
                  <b>
                    {stationName(trip.from, lang)} → {stationName(trip.to, lang)}
                  </b>{' '}
                  <span className="mu">· {formatDate(trip.date, lang)}</span>
                </p>
              </div>
              <button type="button" className="b3" onClick={() => go('home')}>
                {T('বদলান', 'Change')}
              </button>
            </div>
            <Sel
              label={T('ট্রেন', 'Train')}
              value={train?.number ?? ''}
              options={[
                { value: '', label: T('ট্রেন না বেছে সময় দিয়ে Auto', 'Auto, by departure time') },
                ...trains.map((t) => ({ value: t.number, label: `${t.number} · ${trainName(t, lang)}` })),
              ]}
              onChange={(value) => set({ train: value })}
            />
            {!train && (
              <Seg
                label={T('ছাড়ার সময় দিয়ে Auto', 'Departure time for Auto')}
                value={prefs.slot}
                options={SLOTS.map((s) => [s, s] as const)}
                onChange={(slot) => set({ slot })}
                twoRows
              />
            )}
            <Sel
              label={T('আসনের শ্রেণি', 'Seat class')}
              value={trip.cls}
              options={classOptions(lang)}
              onChange={(cls) => setTrip({ cls: cls as SeatClassCode })}
            />
            <details className="fold">
              <summary>{T('Backup ট্রেন ও class', 'Backup train and class')}</summary>
              <div className="net">
                <Sel label={T('2য় পছন্দ', '2nd choice')} value={prefs.backup1} options={backups} onChange={(v) => set({ backup1: v })} />
                <Sel label={T('3য় পছন্দ', '3rd choice')} value={prefs.backup2} options={backups} onChange={(v) => set({ backup2: v })} />
                <p className="mu sm">
                  {T(
                    'প্রথমটায় না পেলে একই ফলাফলে 2য়, তারপর 3য় দেখে। কোথাও না পেলে তবেই আবার Search।',
                    'If the first has no seats, the 2nd and then the 3rd are checked on the same results before a new search.',
                  )}
                </p>
              </div>
            </details>
          </section>

          <section className="card">
            <h2>{T('সিটের নিয়ম', 'Seat rules')}</h2>
            <Seg
              label={T('ঠিক কতটি সিট (সব একই বগিতে)', 'How many seats (all in one coach)')}
              value={trip.seats}
              options={[
                [1, '1'],
                [2, '2'],
                [3, '3'],
                [4, '4'],
              ]}
              onChange={(seats) => setTrip({ seats })}
            />
            <Sel
              label={T('কম সিট পাওয়া গেলে', 'If fewer seats are free')}
              value={minSeats}
              options={minOptions}
              onChange={(v) => set({ minSeats: v as SeatPrefs['minSeats'] })}
            />
            <Seg
              label={T('Comfort mode (Assist 7.2)', 'Comfort mode (Assist 7.2)')}
              value={prefs.comfort}
              options={[
                ['strict', 'Strict'],
                ['balanced', 'Balanced'],
                ['flexible', 'Flexible'],
              ]}
              onChange={(comfort) => set({ comfort })}
            />
            <p className="mu sm">
              {
                {
                  strict: T(
                    'আরাম আগে: একদম সামনে-পেছনের সারি বাদ, 2 সিটে পাশাপাশি লাগবেই।',
                    'Comfort first: skips the front and back rows, and two seats must be together.',
                  ),
                  balanced: T(
                    'মাঝের সারি আগে, না পেলে একই বগির অন্য ভালো সিট। সাধারণত এটাই ভালো।',
                    'Middle rows first, then other good seats in the same coach. Best for most trips.',
                  ),
                  flexible: T(
                    'সিট পাওয়া আগে: পুরো সংখ্যা মিললেই একই বগির যেকোনো ভালো জায়গা।',
                    'Availability first: any good place in one coach that has all the seats.',
                  ),
                }[prefs.comfort]
              }
            </p>
            {trip.seats === 2 && (
              <Sel
                label={T('2টি সিটের পছন্দ (Assist 7.2)', 'For two seats (Assist 7.2)')}
                value={prefs.pair}
                options={pairOptions}
                onChange={(v) => set({ pair: v as SeatPrefs['pair'] })}
              />
            )}
            <Tgl
              label={T('শুধু একই বা পাশের সারি', 'Same or next row only')}
              hint={T('3–4 সিটে দূরের সারি নেবে না', 'For 3–4 seats, no far-apart rows')}
              checked={prefs.sameRows}
              onChange={(sameRows) => set({ sameRows })}
            />
            <Tgl
              label={T('সিট পাওয়ার সম্ভাবনা বাড়ান', 'Raise the chance of getting seats')}
              hint={T(
                'সামনে বা পেছনের সারি শুধু জোড়া হলে; 4 সিটে শেষে আলাদা সিট',
                'Front or back rows only as a pair; for 4 seats, separate seats as a last step',
              )}
              checked={prefs.flexSeats}
              onChange={(flexSeats) => set({ flexSeats })}
            />
          </section>

          <section className="card">
            <h2>{T('বগি', 'Coach')}</h2>
            <Pick
              label={T('বগি', 'Coach')}
              placeholder="Auto"
              allowOther
              value={coach}
              options={[
                { value: 'auto', label: T('Auto · সাধারণ বগি', 'Auto · regular coaches') },
                ...coachOptions(train ?? trains[0]),
              ]}
              onChange={(v) => set({ coach: v })}
            />
            <div className="g2">
              <Inp
                label={T('আগে দেখুন', 'Check first')}
                value={prefs.coachFirst}
                placeholder="GHA, UMA"
                onChange={(v) => set({ coachFirst: v.toUpperCase() })}
              />
              <Inp
                label={T('বাদ দিন', 'Skip')}
                value={prefs.coachSkip}
                placeholder="TA"
                onChange={(v) => set({ coachSkip: v.toUpperCase() })}
              />
            </div>
            <Tgl
              label={T('সব বগি তুলনা করুন', 'Compare all coaches')}
              hint={T('সেরা group পেতে সব উপযুক্ত বগি দেখে (Assist 7.2)', 'Checks every suitable coach for the best group (Assist 7.2)')}
              checked={prefs.scanCoaches}
              onChange={(scanCoaches) => set({ scanCoaches })}
            />
            <Tgl
              label={T('XTR বগিও খুঁজুন', 'Search XTR coaches too')}
              hint={T('অতিরিক্ত charge লাগতে পারে', 'May cost extra')}
              checked={prefs.xtr}
              onChange={(xtr) => set({ xtr })}
            />
          </section>
        </div>

        <div className="col">
          <section className="card">
            <h2>{T('নির্দিষ্ট সময়ে চালান (Arm)', 'Run at a set time (Arm)')}</h2>
            <div className="g2">
              <Inp label={T('Release তারিখ', 'Release date')} type="date" value={releaseDate} onChange={(v) => set({ releaseDate: v })} />
              <Inp
                label={T('সময় (বাংলাদেশ)', 'Time (Bangladesh)')}
                type="time"
                value={prefs.releaseTime}
                onChange={(v) => set({ releaseTime: v })}
              />
            </div>
            <div className="note g">
              <Icon name="timer" />
              <div>
                {T(
                  `এই যাত্রার টিকিট খুলবে ${opening.opensAtDhakaLabel}। Extension সাইটের ঘড়ির সাথে মিলিয়ে চলে, আগে Search দেয় না।`,
                  `Tickets for this journey open ${opening.opensAtDhakaLabel}. The extension follows the site's clock and never searches early.`,
                )}
              </div>
            </div>
            <ul className="net sm">
              {[
                T('পোর্টালে login করা আছে', 'Signed in on the portal'),
                T('একটাই Railway tab খোলা, আর সেটা সামনে', 'Only one Railway tab, and it is in front'),
                T('From, To, তারিখ, class মিলেছে', 'From, To, date and class match'),
              ].map((text) => (
                <li key={text} className="row">
                  <Icon name="check" /> {text}
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2>{T('না পেলে', 'If nothing is found')}</h2>
            <Tgl
              label="Auto Retry"
              hint={T(
                'সিট না পেলে নিজে আবার Search। সিটে click হয়ে গেলে আর retry নয়',
                'Searches again by itself. Never retries after a seat has been clicked',
              )}
              checked={prefs.retry}
              onChange={(retry) => set({ retry })}
            />
            {prefs.retry && (
              <div className="g2">
                <Sel
                  label={T('প্রতি চেষ্টার মাঝে', 'Between tries')}
                  value={prefs.retryEvery}
                  options={['2', '3', '5', '10'].map((s) => ({ value: s, label: T(`${s} সেকেন্ড`, `${s} seconds`) }))}
                  onChange={(v) => set({ retryEvery: v as SeatPrefs['retryEvery'] })}
                />
                <Sel
                  label={T('সর্বোচ্চ সময়', 'Time limit')}
                  value={prefs.retryLimit}
                  options={[
                    ...['10', '30', '60'].map((m) => ({ value: m, label: T(`${m} মিনিট`, `${m} minutes`) })),
                    { value: '0', label: T('Stop না চাপা পর্যন্ত', 'Until you press Stop') },
                  ]}
                  onChange={(v) => set({ retryLimit: v as SeatPrefs['retryLimit'] })}
                />
              </div>
            )}
            <Tgl label={T('ফলাফল শব্দে জানান', 'Play a sound with the result')} checked={prefs.sound} onChange={(sound) => set({ sound })} />
            <div className="li">
              <div className="gr">
                <b>{T('Disclaimer-এ I AGREE নিজে চাপা', 'Press I AGREE on the disclaimer')}</b>
                <div className="mu sm">
                  {T(
                    'পোর্টালের শর্ত পড়ে extension-এর panel থেকে নিজে চালু করবেন। এখান থেকে এটা পাঠানো হয় না।',
                    "Read the portal's terms and turn this on in the extension panel yourself. It is never sent from here.",
                  )}
                </div>
              </div>
              <span className="tag">{T('Extension-এ', 'In the extension')}</span>
            </div>
            <div className="li">
              <div className="gr">
                <b>Auto Continue</b>
                <div className="mu sm">
                  {T('সব সিট যাচাইয়ের পর Continue একবার চাপে', 'Presses Continue once after every seat is checked')}
                </div>
              </div>
              <span className="tag g">{T('সবসময় চালু', 'Always on')}</span>
            </div>
          </section>

          <section className="card">
            <h2>Extension</h2>
            {(
              [
                [
                  'Assist Pro 0.10.0',
                  T(
                    'Main extension: test-এ বেশি বার পুরো সিট পেয়েছে। Chrome, Edge, আর Android-এ Firefox',
                    'Main extension: got the full group more often in tests. Chrome, Edge, and Firefox on Android',
                  ),
                  'RAR-Rail-Assist-Pro',
                ],
                [
                  'Assist 7.2.0',
                  T('Comfort mode, আলাদা 2 সিট বা সব বগি তুলনা লাগলে', 'For comfort mode, two separate seats or comparing all coaches'),
                  'RAR-Rail-Assist',
                ],
              ] as const
            ).map(([name, detail, repo], i) => (
              <div key={repo} className="li">
                <div className="gr">
                  <b>{name}</b>
                  <div className="mu sm">{detail}</div>
                </div>
                <a
                  className={i ? 'b2' : 'b1'}
                  href={`https://github.com/ruhulaminrevens/${repo}/releases/latest`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name="download" /> Download
                </a>
              </div>
            ))}
            <p className="mu sm">
              {T('একসাথে একটাই চালু রাখুন, নইলে একই পাতায় দুটি panel আসে।', 'Keep only one of them on, otherwise two panels appear on the page.')}
            </p>
            <p className="mu sm">
              {T(
                'Download করতে RAR-এর GitHub login লাগে। এই version বা নতুনটা থাকলে পছন্দগুলো নিজে বসে, আর ধরা সিট ও সিট-সংখ্যা app-এ ফেরত আনা যায়।',
                "Downloading needs the RAR GitHub login. These versions or newer read your choices and can send held seats and seat counts back to the app.",
              )}
            </p>
            <details className="fold">
              <summary>{T('Shortcut ও diagnostics', 'Shortcuts and diagnostics')}</summary>
              <div className="net sm">
                <p>Alt+Shift+R: Run · Alt+Shift+S: Stop · Alt+Shift+H: panel</p>
                <p>
                  {T(
                    'সিট Preview, পেজ আবার পড়া, Diagnostics আর Timing সেভ করার button extension-এর panel-এ আছে।',
                    'Seat preview, reading the page again, and saving diagnostics or timing are in the extension panel.',
                  )}
                </p>
              </div>
            </details>
          </section>
        </div>
      </div>

      <div className="note">
        <Icon name="shield" />
        <div>
          {T(
            'Login, OTP, CAPTCHA, যাত্রীর তথ্য আর payment সবসময় আপনি নিজে করবেন। সিট ধরা মানেই টিকিট নিশ্চিত নয়।',
            'You always do login, OTP, CAPTCHA, passenger details and payment yourself. A held seat is not yet a ticket.',
          )}
        </div>
      </div>
      <div className="bt">
        <button type="button" className="b1" onClick={openWithSettings}>
          <Icon name="puzzle" /> {T('Settings সহ খুলুন', 'Open with settings')}
        </button>
        <button type="button" className="b2" onClick={copySettings}>
          {T('Settings copy', 'Copy settings')}
        </button>
      </div>
    </>
  );
}
