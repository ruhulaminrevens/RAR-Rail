import { useState } from 'react';
import { buildOfficialPortalUrl, calculateBookingWindow } from '../../../shared/booking-window';
import { STATION_BY_ID, TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { withExtensionSettings } from '../../../shared/extension-link';
import { launchIds, MAX_IDS_AT_ONCE, type LaunchId } from '../../../shared/family-launch';
import type { GroupBookingPlan } from '../../../shared/types';
import { seatCoaches, shareOnWhatsApp, trainLabel } from '../lib/format';
import { loadSeatPrefs } from '../lib/seat-prefs';
import { useUi } from '../lib/ui';
import { Seg } from './fields';
import { Icon } from './Icon';

const FIRST_SHOWN = 3;

/** Prepares one extension link for each family ID, so that all of them can search at the same moment. */
export function FamilyLaunch({ plan }: { plan: GroupBookingPlan }) {
  const { lang, T, trip, say } = useUi();
  const [rule, setRule] = useState<'pairs' | 'full'>('pairs');
  const [copied, setCopied] = useState<string[]>([]);
  const from = STATION_BY_ID[plan.fromStationId];
  const to = STATION_BY_ID[plan.toStationId];
  const train = TRAIN_BY_NUMBER[plan.trainNumber];
  if (!from || !to || !train) return null;

  const coaches = seatCoaches(train)
    .filter((c) => c.classCode === plan.classCode)
    .map((c) => c.code);
  const ids = launchIds(plan.slots, coaches);
  const opening = calculateBookingWindow(plan.journeyDate, train.zone, new Date(), trip.rule);
  const openingDhaka = new Date(Date.parse(opening.opensAtIso) + 6 * 60 * 60 * 1000).toISOString();
  if (ids.length === 0 || opening.isPastJourney) return null;

  const link = (id: LaunchId) => {
    const prefs = loadSeatPrefs();
    return withExtensionSettings(buildOfficialPortalUrl(from, to, plan.journeyDate, plan.classCode), {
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
    });
  };
  const idName = (id: LaunchId) => T(`ফ্যামিলি ID ${id.slotIndex}`, `Family ID ${id.slotIndex}`);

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

  return (
    <details className="fold launch">
      <summary>
        <Icon name="timer" size={18} />
        {ids.length > 1 ? T(`${ids.length}টি ID একসাথে চালান`, `Run ${ids.length} IDs together`) : T('বাকি ID চালান', 'Run the remaining ID')}
      </summary>
      <div className="net">
        <p className="sm">
          {opening.isOpenNow ? (
            T('টিকিট এখন খোলা। প্রতিটি window-তে Run দিন।', 'Tickets are open now. Press Run in every window.')
          ) : (
            <>
              {T('টিকিট খুলবে', 'Tickets open')} <b>{opening.opensAtDhakaLabel}</b>
            </>
          )}
        </p>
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
        <ul className="lids">
          {ids.map((id) => (
            <li key={id.slotId}>
              <div className="gr">
                <b>{idName(id)}</b>
                <div className="mu sm">
                  {id.rest ? T(`বাকি ${id.seats} সিট`, `${id.seats} seats left`) : T(`${id.seats} সিট`, `${id.seats} seats`)}
                  {id.first.length > 0 && T(` · আগে ${id.first[0]}`, ` · coach ${id.first[0]} first`)}
                </div>
              </div>
              <button type="button" className="b2" onClick={() => copy(id)}>
                <Icon name={copied.includes(id.slotId) ? 'check' : 'file'} /> Link copy
              </button>
              <button type="button" className="ib" onClick={() => send(id)} aria-label={T(`${idName(id)}-র link WhatsApp-এ পাঠান`, `Send the link of ${idName(id)} on WhatsApp`)}>
                <Icon name="whatsapp" />
              </button>
            </li>
          ))}
        </ul>
        <ol className="steps-l sm">
          <li>{T('PC-তে প্রত্যেক সদস্যের জন্য আলাদা Chrome profile খুলুন। প্রতিটায় Pro extension বসান।', 'On a PC, open a separate Chrome profile for each member, with the Pro extension in each.')}</li>
          <li>{T('সদস্য নিজের railway account-এ login করবেন। তারপর তাঁর link ওই window-তে paste করুন।', 'The member signs in to their own railway account. Then paste their link in that window.')}</li>
          <li>{T('Panel-এর settings মিলিয়ে Arm দিন। সব window পাশাপাশি খোলা রাখুন, আড়ালে গেলে থেমে যায়।', 'Check the panel and press Arm. Keep all windows visible side by side; a hidden one stops.')}</li>
          <li>{T('সিট ধরা হলে OTP আর payment প্রতিটি ID-তে নিজে করুন।', 'Once seats are held, do the OTP and payment of each ID yourself.')}</li>
        </ol>
        <p className="mu sm">
          {T(
            `একসাথে সর্বোচ্চ ${MAX_IDS_AT_ONCE}টি ID। শুধু পরিবারের নিজের ID, তাঁদের সম্মতিতে। Link 24 ঘণ্টা চলে, তাই টিকিট খোলার আগের রাতে নিন। সিট পাওয়ার নিশ্চয়তা নেই, আর এক PC থেকে কয়েকটি ID চালালে পোর্টাল আটকাতে পারে।`,
            `At most ${MAX_IDS_AT_ONCE} IDs at once. Only your family's own IDs, with their consent. A link works for 24 hours, so take it the night before. Seats are not guaranteed, and the portal may block several IDs from one PC.`,
          )}
        </p>
      </div>
    </details>
  );
}
