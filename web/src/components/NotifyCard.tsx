import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { NOTIFY_CHANNELS, NOTIFY_EVENTS, type NotifyChannel, type NotifyEvent, type NotifyPrefs } from '../../../shared/notify';
import type { PublicUser } from '../../../shared/types';
import { api } from '../lib/api';
import { errorText } from '../lib/format';
import { disablePush, enablePush, getPushState, type PushState } from '../lib/push';
import { useUi } from '../lib/ui';
import { CardHead } from './CardHead';
import { Inp } from './fields';
import { Icon } from './Icon';

const BOT_URL = 'https://t.me/rar_rail_bot';

/** Where alerts go: Telegram, this phone, and which event uses which. */
export function NotifyCard({ user, onUserUpdated }: { user: PublicUser; onUserUpdated: (user: PublicUser) => void }) {
  const { T, say } = useUi();
  const [chatId, setChatId] = useState(user.telegramChatId ?? '');
  const [pushState, setPushState] = useState<PushState | null>(null);
  const [server, setServer] = useState<{ prefs: NotifyPrefs; vapidPublicKey: string; devices: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setPushState(await getPushState());
    const res = await api.getNotify();
    setServer({ prefs: res.settings.prefs, vapidPublicKey: res.vapidPublicKey, devices: res.settings.pushDevices });
  }, []);

  useEffect(() => {
    load().catch((err) => say(errorText(err, T)));
    // Once, when the card appears.
  }, [load]);

  const events: Record<NotifyEvent, string> = {
    drop15: T('টিকিট খোলার 15 মিনিট আগে', '15 minutes before tickets open'),
    drop5: T('টিকিট খোলার 5 মিনিট আগে', '5 minutes before tickets open'),
    seats: T('Run সিট ধরলে', 'A Run holds seats'),
    checkin: T('পরিবারের কেউ অবস্থান জানালে', 'A family member shares a position'),
    train: T('Follow করা ট্রেনের খবর', 'News of a train you follow'),
    arrival: T('গন্তব্যের কাছে, নামার সময়', 'Near the destination, time to get off'),
    notice: T('রেলওয়ে নোটিশ', 'Railway notices'),
  };
  const channels: Record<NotifyChannel, string> = { telegram: 'Telegram', push: T('ফোন', 'Phone') };

  async function saveTelegram(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.linkTelegram(chatId.trim() || null);
      onUserUpdated({ ...user, telegramChatId: res.telegramChatId });
      say(
        res.telegramChatId
          ? T('Telegram যুক্ত হয়েছে।', 'Telegram is linked.')
          : T('Telegram সরানো হয়েছে।', 'Telegram has been removed.'),
      );
    } catch (err) {
      say(errorText(err, T));
    }
  }

  async function togglePush() {
    if (!server) return;
    setBusy(true);
    try {
      if (pushState === 'on') {
        await disablePush();
        say(T('এই ফোনে notification বন্ধ হয়েছে।', 'Notifications are off on this device.'));
      } else {
        const next = await enablePush(server.vapidPublicKey);
        say(
          next === 'on'
            ? T('এই ফোনে notification চালু হয়েছে।', 'Notifications are on for this device.')
            : T('Notification-এর অনুমতি দেওয়া হয়নি।', 'Notification permission was not given.'),
        );
      }
      await load();
    } catch {
      say(T('Notification চালু করা যায়নি। Page refresh করে আবার চেষ্টা করুন।', 'Could not change notifications. Refresh and try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function savePref(event: NotifyEvent, channel: NotifyChannel, on: boolean) {
    if (!server) return;
    const before = server.prefs;
    const prefs = { ...before, [event]: { ...before[event], [channel]: on } };
    setServer({ ...server, prefs });
    try {
      await api.saveNotifyPrefs(prefs);
    } catch (err) {
      setServer({ ...server, prefs: before });
      say(errorText(err, T));
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      const res = await api.testNotify();
      const places = [res.telegram ? 'Telegram' : '', res.push > 0 ? T(`${res.push}টি ফোন/browser`, `${res.push} ${res.push === 1 ? 'device' : 'devices'}`) : ''].filter(Boolean);
      say(
        places.length
          ? T(`পরীক্ষার বার্তা গেছে: ${places.join(', ')}।`, `Test message sent to: ${places.join(', ')}.`)
          : T('কোথাও বার্তা যায়নি। আগে Telegram বা ফোনের notification চালু করুন।', 'Nothing was sent. Turn on Telegram or phone notifications first.'),
      );
    } catch (err) {
      say(errorText(err, T));
    } finally {
      setBusy(false);
    }
  }

  const pushHelp: Partial<Record<PushState, string>> = {
    'needs-install': T(
      'iPhone-এ আগে Safari-র Share থেকে “Add to Home Screen” দিন। তারপর Home Screen-এর RAR Rail খুলে এখানে চালু করুন।',
      'On iPhone, first use Share in Safari and “Add to Home Screen”. Then open RAR Rail from the Home Screen and turn it on here.',
    ),
    unsupported: T(
      'এই browser-এ notification চলে না। Chrome, Edge, Firefox বা Safari-তে rail.freebangla.com খুলুন।',
      'This browser has no notifications. Open rail.freebangla.com in Chrome, Edge, Firefox or Safari.',
    ),
    denied: T(
      'Browser-এ এই সাইটের notification বন্ধ করা আছে। Browser-এর site settings থেকে Allow করুন।',
      'Notifications for this site are blocked. Allow them in the site settings of your browser.',
    ),
  };

  return (
    <section className="card" id="set-alerts">
      <CardHead icon="bell" tone="a" title={T('এলার্ট', 'Alerts')} note={T('কোন খবর কোথায় যাবে', 'Which news goes where')} />

      <form className="hub" onSubmit={saveTelegram}>
        <div className="row">
          <span className="mark">
            <Icon name="send" />
          </span>
          <div className="gr">
            <h3>Telegram</h3>
            <div className="mu sm">{T('@rar_rail_bot · বিনা খরচে', '@rar_rail_bot · free')}</div>
          </div>
          <span className={user.telegramChatId ? 'tag g' : 'tag'}>
            {user.telegramChatId ? T('যুক্ত', 'Linked') : T('যুক্ত নয়', 'Not linked')}
          </span>
        </div>
        <Inp
          label="Telegram Chat ID"
          inputMode="numeric"
          value={chatId}
          onChange={setChatId}
          placeholder={T('bot-এ /id লিখলে পাবেন', 'Send /id to the bot to get it')}
        />
        <div className="bt">
          <button type="submit" className="b2">
            {T('সেভ করুন', 'Save link')}
          </button>
          <a className="b2" href={BOT_URL} target="_blank" rel="noopener noreferrer">
            <Icon name="external" /> {T('Bot খুলুন', 'Open bot')}
          </a>
        </div>
      </form>

      <div className="hub">
        <div className="row">
          <span className="mark">
            <Icon name="phone" />
          </span>
          <div className="gr">
            <h3>{T('ফোনের notification', 'Phone notifications')}</h3>
            <div className="mu sm">{T('এই app থেকে সরাসরি · বিনা খরচে', 'Straight from this app · free')}</div>
          </div>
          <span className={pushState === 'on' ? 'tag g' : 'tag'}>{pushState === 'on' ? T('চালু', 'On') : T('বন্ধ', 'Off')}</span>
        </div>
        {pushState && pushHelp[pushState] ? (
          <p className="sm">{pushHelp[pushState]}</p>
        ) : (
          <button type="button" className={pushState === 'on' ? 'b2' : 'b1'} onClick={() => void togglePush()} disabled={busy || !server}>
            <Icon name="bell" />
            {pushState === 'on' ? T('এই ফোনে বন্ধ করুন', 'Turn off on this device') : T('এই ফোনে চালু করুন', 'Turn on for this device')}
          </button>
        )}
        {server && server.devices > 0 && (
          <p className="mu sm">{T(`মোট ${server.devices}টি ফোন বা browser-এ চালু আছে।`, `On for ${server.devices} ${server.devices === 1 ? 'device' : 'devices'}.`)}</p>
        )}
      </div>

      <div className="hub">
        <div className="row">
          <span className="mark">
            <Icon name="whatsapp" />
          </span>
          <div className="gr">
            <h3>WhatsApp</h3>
            <div className="mu sm">
              {T(
                'টিকিট, গ্রুপ আর অবস্থান share button দিয়ে পাঠান, বিনা খরচে। নিজে থেকে বার্তা যায় না।',
                'Share tickets, groups and positions with the share buttons, free. It does not send by itself.',
              )}
            </div>
          </div>
        </div>
      </div>

      {server && (
        <div className="scr">
          <table className="tb" style={{ minWidth: 0 }}>
            <thead>
              <tr>
                <th scope="col">{T('কোন খবর', 'Which news')}</th>
                {NOTIFY_CHANNELS.map((channel) => (
                  <th key={channel} scope="col" style={{ width: 76 }}>
                    {channels[channel]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {NOTIFY_EVENTS.map((event) => (
                <tr key={event}>
                  <th scope="row">{events[event]}</th>
                  {NOTIFY_CHANNELS.map((channel) => (
                    <td key={channel}>
                      <label className="tg" style={{ padding: 0 }}>
                        <input
                          type="checkbox"
                          aria-label={`${events[event]}, ${channels[channel]}`}
                          checked={server.prefs[event][channel]}
                          onChange={(e) => void savePref(event, channel, e.target.checked)}
                        />
                      </label>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button type="button" className="b2" onClick={() => void sendTest()} disabled={busy}>
        <Icon name="bell" /> {T('পরীক্ষার বার্তা পাঠান', 'Send a test message')}
      </button>
    </section>
  );
}
