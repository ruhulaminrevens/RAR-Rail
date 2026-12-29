import { useEffect, useState } from 'react';
import { BOOKING_RULES, type BookingRuleMode } from '../../../shared/booking-window';
import { checkForUpdate, clearAndReload, sizeText, storedBytes, useUpdateReady } from '../lib/app-update';
import { formatDate, ruleName } from '../lib/format';
import { useUi } from '../lib/ui';
import { CardHead } from './CardHead';
import { Icon } from './Icon';
import { SetRow } from './SetRow';

const releasedOn = new Date(__APP_RELEASED_AT__).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });

/** Which version runs here, a fresh copy of the server's data, and the app files kept on this device. */
export function AppDataCard({ onSync }: { onSync: () => Promise<boolean> }) {
  const { T, say, trip, setTrip } = useUi();
  const updateReady = useUpdateReady();
  const [busy, setBusy] = useState<'check' | 'sync' | 'clear' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [bytes, setBytes] = useState<number | null>(null);

  useEffect(() => {
    void storedBytes().then(setBytes);
  }, []);

  async function check() {
    setBusy('check');
    const result = await checkForUpdate();
    setBusy(null);
    // When one is found, the update message itself says so
    if (result === 'latest') say(T('আপনার কাছে সবচেয়ে নতুন version-ই আছে।', 'You have the latest version.'));
    if (result === 'failed') say(T('নতুন version দেখা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not check for a new version. Check your connection and try again.'));
  }

  async function sync() {
    setBusy('sync');
    const ok = await onSync();
    setBusy(null);
    say(
      ok
        ? T('Server থেকে নতুন তথ্য এসেছে।', 'Fresh data has been loaded.')
        : T('Sync হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not sync. Check your connection and try again.'),
    );
  }

  function clear() {
    // Clearing without a connection would leave nothing to open
    if (!navigator.onLine) {
      say(T('এর জন্য ইন্টারনেট লাগবে।', 'This needs an internet connection.'));
      return;
    }
    setBusy('clear');
    void clearAndReload();
  }

  return (
    <section className="card" id="set-app">
      <CardHead icon="download" tone="g" title={T('App ও data', 'App and data')} note={T('Version, sync আর এই device-এর copy', 'Version, sync and the copy on this device')} />
      <div className="sets">
        <SetRow
          title={`Version ${__APP_VERSION__}`}
          hint={
            updateReady
              ? T('নতুন version তৈরি, শুধু আপডেট করা বাকি', 'A new version is ready to use')
              : `${formatDate(releasedOn)} · ${T('নতুন version নিজে থেকে আসে', 'New versions arrive by themselves')}`
          }
        >
          {updateReady ? (
            <button type="button" className="b1" onClick={() => window.location.reload()}>
              <Icon name="refresh" /> {T('আপডেট করুন', 'Update')}
            </button>
          ) : (
            <button type="button" className="b2" disabled={busy !== null} onClick={() => void check()}>
              <Icon name="refresh" /> {busy === 'check' ? T('দেখা হচ্ছে', 'Checking') : T('আপডেট দেখুন', 'Check for update')}
            </button>
          )}
        </SetRow>
        <SetRow
          title={T('টিকিট খোলার নিয়ম', 'Ticket opening rule')}
          hint={T('Auto তারিখ দেখে নিজে হিসাব করে। শুধু রেলওয়ে আলাদা নিয়ম দিলে বদলান।', 'Auto works it out from the date. Change it only when the railway announces another rule.')}
        >
          <select id="set-rule" className="in" aria-label={T('টিকিট খোলার নিয়ম', 'Ticket opening rule')} value={trip.rule} onChange={(e) => setTrip({ rule: e.target.value as BookingRuleMode })}>
            {BOOKING_RULES.map((rule) => (
              <option key={rule} value={rule}>
                {ruleName(rule, T)}
              </option>
            ))}
          </select>
        </SetRow>
        <SetRow title="Sync" hint={T('অ্যাকাউন্ট আর নোটিশ server থেকে আবার আনে', 'Loads your account and notices again')}>
          <button type="button" className="b2" disabled={busy !== null} onClick={() => void sync()}>
            <Icon name="history" /> {busy === 'sync' ? T('Sync হচ্ছে', 'Syncing') : T('এখনই sync', 'Sync now')}
          </button>
        </SetRow>
        <SetRow
          title={bytes === null ? 'Offline copy' : `Offline copy ${sizeText(bytes)}`}
          hint={
            confirming
              ? T('App-এর file মুছে আবার নামবে। টিকিট আর প্ল্যান থাকবে।', 'App files are downloaded again. Tickets and plans stay.')
              : T('ইন্টারনেট ছাড়াও চলে। মুছলে টিকিট আর প্ল্যান থাকবে।', 'Works offline. Clearing keeps your tickets and plans.')
          }
        >
          {confirming ? (
            <div className="two">
              <button type="button" className="b2" disabled={busy !== null} onClick={() => setConfirming(false)}>
                {T('না', 'Cancel')}
              </button>
              <button type="button" className="b2 rdx" disabled={busy !== null} onClick={clear}>
                {busy === 'clear' ? T('মুছছে', 'Clearing') : T('হ্যাঁ, মুছুন', 'Yes, clear')}
              </button>
            </div>
          ) : (
            <button type="button" className="b2 rdx" disabled={busy !== null} onClick={() => setConfirming(true)}>
              <Icon name="trash" /> {T('মুছে reload', 'Clear & reload')}
            </button>
          )}
        </SetRow>
      </div>
    </section>
  );
}
