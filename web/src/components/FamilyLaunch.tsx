import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { buildOfficialPortalUrl, calculateBookingWindow } from '../../../shared/booking-window';
import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { withExtensionSettings, type ExtensionSettings } from '../../../shared/extension-link';
import { launchIds, MAX_IDS_AT_ONCE, type LaunchId } from '../../../shared/family-launch';
import { canRun, canStop, MAX_WAIT_MS, RUN_EXTENSION_VERSION, runStatus, type HeldNow, type RunStatus, type RunWindow } from '../../../shared/run-windows';
import type { GroupBookingPlan } from '../../../shared/types';
import { api } from '../lib/api';
import { seatCoaches, shareOnWhatsApp, trainLabel } from '../lib/format';
import { openFloating, useRunWindows } from '../lib/run-windows';
import { loadSeatPrefs } from '../lib/seat-prefs';
import { useUi } from '../lib/ui';
import { Seg } from './fields';
import { Icon } from './Icon';

const FIRST_SHOWN = 3;
/** Statuses where the window's own words tell the person what to do or what is happening. */
const WITH_MESSAGE: RunStatus[] = ['running', 'paused', 'user', 'failed'];

interface Row {
  id: LaunchId;
  win: RunWindow | undefined;
  status: RunStatus;
}

/**
 * Searches seats with several family IDs from this one place: each ID has its own railway window, linked once, and Run
 * and Stop here work in all of them. Needs only the plan, so it can stand on any page.
 */
export function FamilyLaunch({ plan, onBooked }: { plan: GroupBookingPlan; onBooked: (slotId: string, held: HeldNow) => void }) {
  const { lang, T, trip, say, online } = useUi();
  const [rule, setRule] = useState<'pairs' | 'full'>('pairs');
  const [copied, setCopied] = useState<string[]>([]);
  const [linking, setLinking] = useState<number[]>([]);
  const [sending, setSending] = useState(false);
  const [floating, setFloating] = useState<Window | null>(null);
  const { windows, reached, refresh, run, stop } = useRunWindows(online);
  useEffect(() => () => floating?.close(), [floating]);

  const from = STATION_BY_ID[plan.fromStationId];
  const to = STATION_BY_ID[plan.toStationId];
  const train = TRAIN_BY_NUMBER[plan.trainNumber];
  if (!from || !to || !train) return null;

  const coaches = seatCoaches(train)
    .filter((c) => c.classCode === plan.classCode)
    .map((c) => c.code);
  const ids = launchIds(plan.slots, coaches);
  const opening = calculateBookingWindow(plan.journeyDate, train.zone, new Date(), trip.rule);
  if (ids.length === 0 || opening.isPastJourney) return null;
  const opensAt = Date.parse(opening.opensAtIso);
  const openingDhaka = new Date(opensAt + 6 * 60 * 60 * 1000).toISOString();
  const openingTime = opening.opensAtDhakaLabel.split(' · ')[1];
  const tooEarly = opening.msUntilOpen > MAX_WAIT_MS;

  const rows: Row[] = ids.map((id) => {
    const win = windows.find((w) => w.number === id.slotIndex);
    return { id, win, status: runStatus(win, id.slotId) };
  });
  const runnable = rows.filter((r) => canRun(r.status));
  const stoppable = rows.some((r) => canStop(r.status));
  const unlinked = rows.filter((r) => r.status === 'unlinked');

  const portalUrl = buildOfficialPortalUrl(from, to, plan.journeyDate, plan.classCode);
  const settings = (id: LaunchId): ExtensionSettings => {
    const prefs = loadSeatPrefs();
    return {
      train: plan.trainNumber,
      slot: '06-12',
      backups: [],
      count: id.seats,
      min: rule === 'pairs' && id.seats === 4 ? 2 : id.seats,
      comfort: prefs.comfort,
      sameRows: prefs.comfort === 'strict',
      flex: prefs.comfort === 'flexible',
      coach: 'auto',
      first: id.first.join(', '),
      skip: '',
      xtr: prefs.xtr,
      release: opening.isOpenNow ? null : { date: openingDhaka.slice(0, 10), time: openingDhaka.slice(11, 16) },
      retry: prefs.retry,
      every: Number(prefs.retryEvery),
      limit: Number(prefs.retryLimit),
      sound: prefs.sound,
      pairs: rule === 'pairs',
      lane: id.lane,
    };
  };
  const link = (id: LaunchId) => withExtensionSettings(portalUrl, settings(id));
  const idName = (id: LaunchId) => T(`ফ্যামিলি ID ${id.slotIndex}`, `Family ID ${id.slotIndex}`);
  const seatsText = (id: LaunchId) => (id.rest ? T(`বাকি ${id.seats} সিট`, `${id.seats} seats left`) : T(`${id.seats} সিট`, `${id.seats} seats`));

  async function start(chosen: Row[]) {
    setSending(true);
    // Has to come first: the browser opens the floating window only as the direct answer to a click
    const small = floating ?? (await openFloating(110 + rows.length * 74));
    if (small && small !== floating) {
      small.addEventListener('pagehide', () => setFloating(null));
      setFloating(small);
    }
    try {
      await run(
        chosen.map(({ id }) => ({
          number: id.slotIndex,
          slotId: id.slotId,
          trip: { from: from.portalName, to: to.portalName, date: plan.journeyDate, className: plan.classCode },
          settings: settings(id),
        })),
        opening.isOpenNow ? null : opensAt,
      );
    } catch {
      say(T('Run পাঠানো যায়নি। Internet দেখে আবার চাপুন।', 'The Run was not sent. Check the internet and press again.'));
    }
    setSending(false);
  }

  function stopAll() {
    stop().catch(() => say(T('Stop পাঠানো যায়নি। Railway window-তে Stop চাপুন।', 'Stop was not sent. Press Stop in the railway window.')));
  }

  async function connect(id: LaunchId) {
    try {
      const { code } = await api.linkWindow(id.slotIndex);
      await navigator.clipboard.writeText(`${portalUrl}#rarlink=${code}`);
      setLinking((prev) => [...prev, id.slotIndex]);
      say(T(`Link copy হয়েছে। ${idName(id)}-র Chrome window-তে paste করে “যুক্ত করুন” চাপুন।`, `Link copied. Paste it in the Chrome window of ${idName(id)} and press যুক্ত করুন there.`));
    } catch {
      say(T('Link তৈরি বা copy করা যায়নি। আবার চাপুন।', 'The link could not be made or copied. Try again.'));
    }
  }

  async function disconnect(id: LaunchId) {
    await api.unlinkWindow(id.slotIndex).catch(() => say(T('বিচ্ছিন্ন করা যায়নি।', 'Could not disconnect.')));
    setLinking((prev) => prev.filter((n) => n !== id.slotIndex));
    void refresh();
  }

  function copy(id: LaunchId) {
    const done = navigator.clipboard?.writeText(link(id)) ?? Promise.reject(new Error('no clipboard'));
    done.then(
      () => {
        setCopied((prev) => [...prev.filter((s) => s !== id.slotId), id.slotId]);
        say(T(`${idName(id)}-র link copy হয়েছে। ওই সদস্যের Chrome window-তে paste করুন।`, `Link of ${idName(id)} copied. Paste it in that member's Chrome window.`));
      },
      () => say(T('Copy করা যায়নি।', 'Could not copy.')),
    );
  }

  const send = (id: LaunchId) =>
    shareOnWhatsApp(
      [
        `${plan.title} · ${idName(id)}: ${T(`${id.seats} সিট`, `${id.seats} seats`)}`,
        `${trainLabel(plan.trainNumber, lang)} · ${plan.classCode}`,
        `${T('টিকিট খুলবে', 'Tickets open')}: ${opening.opensAtDhakaLabel}`,
        ...(id.first.length > 0 ? [`${T('আগে দেখুন বগি', 'Look first in coach')}: ${id.first.slice(0, FIRST_SHOWN).join(', ')}`] : []),
        link(id),
      ].join('\n'),
    );

  const statusText: Record<RunStatus, [tag: string, text: string]> = {
    unlinked: ['tag', T('যুক্ত নেই', 'Not linked')],
    offline: ['tag r', T('Window বন্ধ', 'Window closed')],
    ready: ['tag g', T('তৈরি', 'Ready')],
    user: ['tag a', T('আপনার কাজ বাকি', 'Needs you')],
    sending: ['tag b', T('পাঠানো হচ্ছে', 'Sending')],
    waiting: ['tag b', T(`${openingTime}-এ শুরু হবে`, `Starts at ${openingTime}`)],
    missed: ['tag r', T('Window সাড়া দেয়নি', 'No answer')],
    running: ['tag b', T('খুঁজছে', 'Searching')],
    paused: ['tag a', T('বিরতিতে', 'Paused')],
    held: ['tag g', T('সিট ধরা হয়েছে', 'Seats held')],
    stopped: ['tag', T('থামানো হয়েছে', 'Stopped')],
    failed: ['tag r', T('থেমে গেছে', 'Ended')],
    other: ['tag a', T('অন্য কাজে ব্যস্ত', 'Busy')],
  };

  const runLabel = opening.isOpenNow
    ? T(`${runnable.length || ids.length}টি ID-তে Run`, `Run ${runnable.length || ids.length} ${(runnable.length || ids.length) === 1 ? 'ID' : 'IDs'}`)
    : T(`${openingTime}-এ Run`, `Run at ${openingTime}`);

  const board = (inFloating: boolean) => (
    <>
      <ul className="lids">
        {rows.map(({ id, win, status }) => (
          <li key={id.slotId}>
            <div className="gr">
              <div className="row">
                <b>{idName(id)}</b>
                <span className={statusText[status][0]}>{statusText[status][1]}</span>
              </div>
              <div className="mu sm run-msg">
                {status === 'held'
                  ? `${win!.held!.seats.join(', ')} · ${T('এখন ওই window-তে OTP আর payment দিন', 'now do the OTP and payment in that window')}`
                  : status === 'unlinked' && linking.includes(id.slotIndex)
                    ? T('Link ওই ID-র Chrome window-তে paste করুন', "Paste the link in that ID's Chrome window")
                    : WITH_MESSAGE.includes(status) && win?.state?.message
                      ? win.state.message.split('\n')[0]
                      : `${seatsText(id)}${id.first.length > 0 ? T(` · আগে ${id.first[0]}`, ` · coach ${id.first[0]} first`) : ''}`}
              </div>
            </div>
            {!inFloating && status === 'unlinked' && (
              <button type="button" className="b2" onClick={() => void connect(id)}>
                <Icon name={linking.includes(id.slotIndex) ? 'check' : 'puzzle'} /> {T('যুক্ত করুন', 'Link')}
              </button>
            )}
            {!inFloating && status === 'held' && (
              <div className="row">
                <button type="button" className="b2" onClick={() => onBooked(id.slotId, win!.held!)}>
                  <Icon name="check" /> {T('কেনা হয়েছে', 'Bought')}
                </button>
                <button type="button" className="ib" onClick={() => void start([{ id, win, status }])} aria-label={T(`${idName(id)}-তে আবার খুঁজুন`, `Search again with ${idName(id)}`)}>
                  <Icon name="refresh" />
                </button>
              </div>
            )}
            {!inFloating && !['unlinked', 'held'].includes(status) && !canStop(status) && (
              <button type="button" className="ib" onClick={() => void disconnect(id)} aria-label={T(`${idName(id)}-র window বিচ্ছিন্ন করুন`, `Disconnect the window of ${idName(id)}`)}>
                <Icon name="x" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!reached && <p className="sm">{T('Server-এ পৌঁছানো যাচ্ছে না, তাই অবস্থা পুরোনো হতে পারে।', 'The server is not answering, so this may be out of date.')}</p>}
      <div className={inFloating ? 'net' : 'g2'}>
        {!inFloating && (
          <button type="button" className="b1" disabled={runnable.length === 0 || sending || tooEarly} onClick={() => void start(runnable)}>
            <Icon name="play" /> {runLabel}
          </button>
        )}
        <button type="button" className="b2" disabled={!stoppable} onClick={stopAll}>
          <Icon name="stop" /> {T('সব থামান', 'Stop all')}
        </button>
      </div>
    </>
  );

  return (
    <section className="launch" aria-label={T('সব ID একসাথে চালান', 'Run all IDs together')}>
      <div className="row sb">
        <h3>{ids.length > 1 ? T(`${ids.length}টি ID একসাথে`, `${ids.length} IDs together`) : T('বাকি ID', 'Remaining ID')}</h3>
        <span className="mu sm">{opening.isOpenNow ? T('টিকিট এখন খোলা', 'Tickets are open now') : `${T('টিকিট খুলবে', 'Tickets open')} ${opening.opensAtDhakaLabel}`}</span>
      </div>
      {online && board(false)}
      {online && tooEarly && <p className="mu sm">{T('টিকিট খোলার 24 ঘণ্টা আগে থেকে Run দেওয়া যাবে।', 'Run can be set from 24 hours before the tickets open.')}</p>}
      {online && !opening.isOpenNow && !tooEarly && (
        <p className="mu sm">{T('Run দিয়ে রাখলে সময়মতো নিজে শুরু হবে। PC চালু আর window গুলো login করা অবস্থায় খোলা রাখুন।', 'Press Run now and it starts by itself on time. Keep the PC on and the windows open and signed in.')}</p>
      )}
      {online && unlinked.length > 0 && (
        <p className="mu sm">
          {T(
            `প্রতিটি ID-র জন্য আলাদা Chrome profile-এ extension ${RUN_EXTENSION_VERSION} বা নতুন লাগবে। যুক্ত করা একবারই।`,
            `Each ID needs its own Chrome profile with extension ${RUN_EXTENSION_VERSION} or newer. Linking is done once.`,
          )}
        </p>
      )}
      {ids.some((id) => id.seats === 4) && (
        <Seg
          label={T('এক বগিতে 4টি না পেলে', 'If no coach has 4 seats')}
          value={rule}
          options={[
            ['pairs', T('2+2 জোড়ায়', 'Pairs, 2+2')],
            ['full', T('4টিই লাগবে', 'Only all 4')],
          ]}
          onChange={setRule}
        />
      )}
      <details className="fold">
        <summary>{T('অন্য PC বা ফোনে link পাঠিয়ে চালান', 'Run on another PC or phone with a link')}</summary>
        <ul className="lids">
          {ids.map((id) => (
            <li key={id.slotId}>
              <b className="gr">{idName(id)}</b>
              <button type="button" className="b2" onClick={() => copy(id)}>
                <Icon name={copied.includes(id.slotId) ? 'check' : 'file'} /> Link copy
              </button>
              <button type="button" className="ib" onClick={() => send(id)} aria-label={T(`${idName(id)}-র link WhatsApp-এ পাঠান`, `Send the link of ${idName(id)} on WhatsApp`)}>
                <Icon name="whatsapp" />
              </button>
            </li>
          ))}
        </ul>
        <p className="mu sm">{T('Link খুললে panel-এ settings বসে যায়, তারপর সেখানে Run বা Arm দিতে হয়। Link 24 ঘণ্টা চলে।', 'The link fills in the panel; press Run or Arm there. A link works for 24 hours.')}</p>
      </details>
      <p className="mu sm">
        {T(
          `একসাথে সর্বোচ্চ ${MAX_IDS_AT_ONCE}টি ID, শুধু পরিবারের নিজের আর তাঁদের সম্মতিতে। সিট পাওয়ার নিশ্চয়তা নেই, আর এক PC থেকে কয়েকটি ID চালালে পোর্টাল আটকাতে পারে।`,
          `At most ${MAX_IDS_AT_ONCE} IDs at once, only your family's own and with their consent. Seats are not guaranteed, and the portal may block several IDs from one PC.`,
        )}
      </p>
      {floating &&
        createPortal(
          <div className="rr run-float" lang={lang}>
            {board(true)}
          </div>,
          floating.document.body,
        )}
    </section>
  );
}
