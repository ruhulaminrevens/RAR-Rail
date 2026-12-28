import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react';
import type { AccountInfo } from '../../../shared/account';
import { DATASET_REVISION } from '../../../shared/br-data';
import type { BillingConfig, PaymentMethod, PaymentRequest, PublicUser } from '../../../shared/types';
import { AppDataCard } from '../components/AppDataCard';
import { Avatar } from '../components/Avatar';
import { Swatches } from '../components/AppMenu';
import { ExtensionCard } from '../components/ExtensionCard';
import { CardHead } from '../components/CardHead';
import { Inp, Seg, Sel } from '../components/fields';
import { Icon, type IconName } from '../components/Icon';
import { NotifyCard } from '../components/NotifyCard';
import { Robot } from '../components/Robot';
import { lockText, SecurityCard } from '../components/SecurityCard';
import { SetRow } from '../components/SetRow';
import type { Lang } from '../i18n';
import { api } from '../lib/api';
import { errorText, planName, roleName, timeAgo } from '../lib/format';
import type { Lock } from '../lib/lock';
import { toProfilePhoto } from '../lib/photo';
import { loadLook, ROBOT_COLOURS, saveLook, START_PAGES, type LookPrefs, type RobotColour } from '../lib/prefs';
import { getPushState } from '../lib/push';
import { RELEASES } from '../lib/releases';
import type { ColorSchemePref } from '../lib/theme';
import { timetableCheckedAt } from '../lib/timetable';
import { useUi, type PageKey } from '../lib/ui';

interface SettingsPageProps {
  pageNames: ReadonlyArray<{ key: PageKey; bn: string; en: string }>;
  account: AccountInfo | null;
  onAccountChange: () => void;
  lock: Lock;
  onChangeLang: (lang: Lang) => void;
  theme: ColorSchemePref;
  onChangeTheme: (pref: ColorSchemePref) => void;
  onUserUpdated: (user: PublicUser) => void;
  onSync: () => Promise<boolean>;
  onLogout: () => void;
  onExitOfflineMode: () => void;
}

export function SettingsPage(props: SettingsPageProps) {
  const { account, onAccountChange, lock, onUserUpdated, onSync, onLogout, onExitOfflineMode } = props;
  const { lang, T, user, online, go } = useUi();
  const checkedAt = timetableCheckedAt();
  const [leaving, setLeaving] = useState(false);
  const [news, setNews] = useState(false);
  const signedIn = user && online ? user : null;

  const sections: Array<[string, IconName, string]> = [
    ['set-look', 'settings', T('দেখার ধরন', 'Appearance')],
    ['set-alerts', 'bell', T('এলার্ট', 'Alerts')],
    ...(signedIn ? [['set-security', 'shield', 'Security'] as [string, IconName, string]] : []),
    ['set-app', 'download', T('App ও data', 'App and data')],
    ['set-extension', 'puzzle', 'Extension'],
    ['set-account', 'users', T('অ্যাকাউন্ট', 'Account')],
  ];

  return (
    <>
      <div className="row">
        <h1 className="gr">{T('সেটিংস', 'Settings')}</h1>
        <button type="button" className="b2" aria-expanded={news} aria-controls="whats-new" onClick={() => setNews((v) => !v)}>
          <Icon name="star" /> {T('নতুন কী', "What's new")}
        </button>
        {signedIn && (
          <button type="button" className="b2" onClick={lock.lock}>
            <Icon name="lock" /> Lock
          </button>
        )}
      </div>

      <section className="card" id="whats-new" hidden={!news}>
        {RELEASES.map((release) => (
          <div key={release.version}>
            <h3>Version {release.version}</h3>
            <ul className="news">
              {release[lang].map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {signedIn && (
        <ProfileCard key={signedIn.name} user={signedIn} account={account} lock={lock} onAccountChange={onAccountChange} onUserUpdated={onUserUpdated} />
      )}

      <nav className="jump" aria-label={T('সেটিংসের ভাগ', 'Settings sections')}>
        {sections.map(([id, icon, label]) => (
          <button key={id} type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start' })}>
            <Icon name={icon} size={18} /> {label}
          </button>
        ))}
        {signedIn?.role === 'admin' && (
          <button type="button" onClick={() => go('admin')}>
            <Icon name="shield" size={18} /> {T('অ্যাডমিন', 'Admin')}
          </button>
        )}
      </nav>

      <div className="cols ch even">
        <div className="col">
          <LookCard {...props} />
          {signedIn && <SecurityCard user={signedIn} account={account} lock={lock} onAccountChange={onAccountChange} />}
          <AppDataCard onSync={onSync} />
        </div>

        <div className="col">
          {signedIn ? (
            <NotifyCard user={signedIn} onUserUpdated={onUserUpdated} />
          ) : (
            <section className="card" id="set-alerts">
              <h2>{T('বার্তা কোথায় যাবে', 'Where messages go')}</h2>
              <p className="mu">
                {T('Telegram আর ফোনের notification ঠিক করতে ইন্টারনেট আর লগইন লাগবে।', 'Setting up Telegram and phone notifications needs the internet and a signed-in account.')}
              </p>
              {!user && (
                <button type="button" className="b1" onClick={onExitOfflineMode}>
                  {T('লগইন করুন', 'Sign in')}
                </button>
              )}
            </section>
          )}

          {signedIn && signedIn.planTier !== 'family_free' && <ProCard user={signedIn} />}

          <section className="card" id="set-account">
            <CardHead icon="users" tone="b" title={T('অ্যাকাউন্ট ও সিস্টেম', 'Account and system')} note={T('প্ল্যান, সময়সূচি আর logout', 'Plan, timetable and sign-out')} />
            <div className="kv">
              {user && (
                <>
                  <Fact label="Role" value={roleName(user.role, T)} />
                  <Fact
                    label={T('প্ল্যান', 'Plan')}
                    value={planName(user.planTier) + (user.planExpiresAt ? ` · ${user.planExpiresAt.slice(0, 10)}` : '')}
                  />
                  <Fact label={T('এলার্টের সীমা', 'Alert limit')} value={String(user.maxActiveWatches)} />
                </>
              )}
              <Fact label={T('সময়সূচি মেলানো', 'Timetable checked')} value={checkedAt ? timeAgo(checkedAt, T) : DATASET_REVISION} />
            </div>
            {user && (
              <button
                type="button"
                className="b2"
                disabled={leaving}
                onClick={() => {
                  setLeaving(true);
                  onLogout();
                }}
              >
                {T('লগআউট করুন', 'Sign out')}
              </button>
            )}
          </section>
        </div>
      </div>

      <div id="set-extension">
        <ExtensionCard />
      </div>
    </>
  );
}

function ProfileCard({
  user,
  account,
  lock,
  onAccountChange,
  onUserUpdated,
}: {
  user: PublicUser;
  account: AccountInfo | null;
  lock: Lock;
  onAccountChange: () => void;
  onUserUpdated: (user: PublicUser) => void;
}) {
  const { T, say } = useUi();
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void getPushState().then((state) => setPushOn(state === 'on'));
  }, []);

  async function run(work: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await work();
      say(done);
    } catch (err) {
      say(errorText(err, T));
    } finally {
      setBusy(false);
    }
  }

  async function choosePhoto(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    let photo: string;
    try {
      photo = await toProfilePhoto(picked);
    } catch {
      say(T('ছবিটা খোলা যায়নি। JPG বা PNG ছবি দিন।', 'This picture could not be opened. Use a JPG or PNG.'));
      return;
    }
    await run(async () => {
      await api.saveProfile({ photo });
      onAccountChange();
    }, T('ছবি সেভ হয়েছে।', 'Photo saved.'));
  }

  function saveName(e: FormEvent) {
    e.preventDefault();
    const next = name.trim();
    void run(async () => {
      await api.saveProfile({ name: next });
      onUserUpdated({ ...user, name: next });
    }, T('নাম সেভ হয়েছে।', 'Name saved.'));
  }

  const on = T('চালু', 'On');
  const off = T('বন্ধ', 'Off');
  const tiles: Array<[IconName, string, string, boolean]> = [
    ['refresh', 'Server', T('সিঙ্ক আছে', 'Synced'), true],
    ['send', 'Telegram', user.telegramChatId ? T('যুক্ত', 'Linked') : T('যুক্ত নয়', 'Not linked'), Boolean(user.telegramChatId)],
    ['bell', 'Notification', pushOn === null ? '…' : pushOn ? on : off, Boolean(pushOn)],
    ['shield', '2FA', !account ? '…' : account.twoFactor ? on : off, Boolean(account?.twoFactor)],
    ['lock', 'Auto-lock', lockText(lock.minutes, T), lock.minutes > 0],
  ];

  return (
    <section className="card prof">
      <div className="prof-t">
        <div className="row">
          <Avatar name={user.name} photo={account?.photo} size={72} />
          <div className="gr">
            <div className="row">
              <h2 className="cut">{user.name}</h2>
              <span className="tag b">{roleName(user.role, T)}</span>
            </div>
            <div className="mu sm cut">{user.email}</div>
            <div className="row">
              <button type="button" className="b3" disabled={busy || !account} onClick={() => file.current?.click()}>
                <Icon name="camera" /> {account?.photo ? T('ছবি বদলান', 'Change photo') : T('ছবি দিন', 'Upload photo')}
              </button>
              {account?.photo && (
                <button
                  type="button"
                  className="b3 rdx"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api.saveProfile({ photo: null });
                      onAccountChange();
                    }, T('ছবি সরানো হয়েছে।', 'Photo removed.'))
                  }
                >
                  <Icon name="trash" /> {T('সরান', 'Remove')}
                </button>
              )}
              <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void choosePhoto(e)} />
            </div>
          </div>
        </div>
        <form className="name" onSubmit={saveName}>
          <Inp label={T('আপনার নাম (অন্যরা যেমন দেখবে)', 'Your name (as others see it)')} required minLength={2} maxLength={60} autoComplete="name" value={name} onChange={setName} />
          <button type="submit" className="b1" disabled={busy || name.trim() === user.name || name.trim().length < 2}>
            {T('সেভ', 'Save')}
          </button>
        </form>
      </div>
      <div className="tiles">
        {tiles.map(([icon, label, value, good]) => (
          <div key={label}>
            <span className={good ? 'ti g' : 'ti'}>
              <Icon name={icon} size={18} />
            </span>
            <div className="gr">
              <span className="mu sm">{label}</span>
              <b>{value}</b>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function LookCard({ pageNames, onChangeLang, theme, onChangeTheme }: SettingsPageProps) {
  const { lang, T } = useUi();
  const [look, setLook] = useState(loadLook);
  const change = (patch: Partial<LookPrefs>) => {
    const next = { ...loadLook(), ...patch };
    setLook(next);
    saveLook(next);
  };
  const colours: Record<RobotColour, string> = {
    blue: T('নীল', 'Blue'),
    teal: T('সবুজাভ নীল', 'Teal'),
    green: T('সবুজ', 'Green'),
    purple: T('বেগুনি', 'Purple'),
    pink: T('গোলাপি', 'Pink'),
    red: T('লাল', 'Red'),
    orange: T('কমলা', 'Orange'),
    slate: T('ধূসর', 'Grey'),
  };

  return (
    <section className="card" id="set-look">
      <CardHead icon="settings" tone="b" title={T('দেখার ধরন', 'Appearance')} note={T('থিম, ভাষা, লেখা আর শুরুর page', 'Theme, language, text and start page')} />
      <div className="set-sw">
        <b>{T('App-এর রঙ', 'App colours')}</b>
        <Swatches named />
      </div>
      <div className="sets wide-c">
        <SetRow title={T('থিম', 'Theme')}>
          <Seg
            bare
            label={T('থিম', 'Theme')}
            value={theme}
            options={[
              ['light', T('লাইট', 'Light')],
              ['dark', T('ডার্ক', 'Dark')],
              ['system', T('সিস্টেম', 'System')],
            ]}
            onChange={onChangeTheme}
          />
        </SetRow>
        <SetRow title={T('ভাষা', 'Language')}>
          <Seg
            bare
            label={T('ভাষা', 'Language')}
            value={lang}
            options={[
              ['bn', 'বাংলা'],
              ['en', 'English'],
            ]}
            onChange={onChangeLang}
          />
        </SetRow>
        <SetRow title={T('লেখার size', 'Text size')}>
          <Seg
            bare
            label={T('লেখার size', 'Text size')}
            value={look.textSize}
            options={[
              ['small', T('ছোট', 'Small')],
              ['normal', T('স্বাভাবিক', 'Normal')],
              ['large', T('বড়', 'Large')],
            ]}
            onChange={(textSize) => change({ textSize })}
          />
        </SetRow>
        <SetRow title="Animation">
          <Seg
            bare
            label="Animation"
            value={look.calm ? 'less' : 'normal'}
            options={[
              ['normal', T('স্বাভাবিক', 'Normal')],
              ['less', T('কম', 'Reduced')],
            ]}
            onChange={(v) => change({ calm: v === 'less' })}
          />
        </SetRow>
        <SetRow title={T('শুরুর page', 'Start page')}>
          <select className="in" aria-label={T('শুরুর page', 'Start page')} value={look.startPage} onChange={(e) => change({ startPage: e.target.value as PageKey })}>
            {pageNames
              .filter((p) => START_PAGES.some((key) => key === p.key))
              .map((p) => (
                <option key={p.key} value={p.key}>
                  {T(p.bn, p.en)}
                </option>
              ))}
          </select>
        </SetRow>
      </div>
      <div className="row bot-c">
        <Robot size={54} />
        <div className="gr">
          <b>{T('Robot-এর রঙ', 'Robot colour')}</b>
          <div className="dabs" role="group" aria-label={T('Robot-এর রঙ', 'Robot colour')}>
            {(Object.keys(ROBOT_COLOURS) as RobotColour[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-label={colours[key]}
                aria-pressed={look.robot === key}
                className={look.robot === key ? 'on' : ''}
                style={{ '--c': ROBOT_COLOURS[key][1] } as CSSProperties}
                onClick={() => change({ robot: key })}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Fact({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? 'wide' : undefined}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

/** Paid plan by bKash, Nagad or Rocket. Members see it only while billing is switched on. */
function ProCard({ user }: { user: PublicUser }) {
  const { T, say } = useUi();
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [durationDays, setDurationDays] = useState<30 | 90 | 365>(30);
  const [method, setMethod] = useState<PaymentMethod>('bkash');
  const [senderLast4, setSenderLast4] = useState('');
  const [trxId, setTrxId] = useState('');

  useEffect(() => {
    api
      .getBillingConfig()
      .then((res) => setConfig(res.config))
      .catch(() => {});
    api
      .getMyPayments()
      .then((res) => setPayments(res.payments))
      .catch(() => {});
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.submitPayment({ durationDays, method, senderLast4, trxId });
      setPayments((prev) => [res.payment, ...prev]);
      setSenderLast4('');
      setTrxId('');
      say(T('জমা হয়েছে। অ্যাডমিন TrxID মিলিয়ে দেখলেই Pro চালু হবে।', 'Submitted. Pro starts once the admin has checked the TrxID.'));
    } catch (err) {
      say(errorText(err, T));
    }
  }

  if (!config || !(config.billingEnabled || user.role === 'admin')) return null;
  const numbers = [
    ['bKash', config.bkashNumber],
    ['Nagad', config.nagadNumber],
    ['Rocket', config.rocketNumber],
  ].filter(([, number]) => number);
  const status: Record<PaymentRequest['status'], [string, string]> = {
    approved: ['tag g', T('অনুমোদিত', 'Approved')],
    pending: ['tag a', T('অপেক্ষায়', 'Pending')],
    rejected: ['tag r', T('বাতিল', 'Rejected')],
  };

  return (
    <section className="card">
      <div className="row sb">
        <h2>{T('Pro প্ল্যান', 'Pro plan')}</h2>
        <span className={config.billingEnabled ? 'tag g' : 'tag'}>
          {config.billingEnabled ? T('চালু', 'On') : T('এখন বন্ধ', 'Off for now')}
        </span>
      </div>
      <p className="mu sm">{T('25টি এলার্ট, গ্রুপ বুকিং আর Telegram এলার্ট।', '25 alerts, group plans and Telegram alerts.')}</p>
      <div className="kv">
        {numbers.length ? (
          numbers.map(([name, number]) => <Fact key={name} label={`${name} Send Money`} value={number ?? ''} />)
        ) : (
          <Fact label="Send Money" value={T('নম্বর এখনো দেওয়া হয়নি', 'No number set yet')} />
        )}
      </div>
      <form className="net" onSubmit={submit}>
        <Sel
          label={T('প্যাকেজ', 'Package')}
          value={String(durationDays)}
          options={config.plans.map((p) => ({ value: String(p.durationDays), label: T(p.labelBn, p.labelEn) }))}
          onChange={(v) => setDurationDays(Number(v) as 30 | 90 | 365)}
        />
        <Seg
          label={T('পেমেন্ট মাধ্যম', 'Payment method')}
          value={method}
          options={[
            ['bkash', 'bKash'],
            ['nagad', 'Nagad'],
            ['rocket', 'Rocket'],
          ]}
          onChange={setMethod}
        />
        <Inp
          label={T('যে নম্বর থেকে পাঠিয়েছেন (শেষ 4 ডিজিট)', 'Sender number (last 4 digits)')}
          required
          inputMode="numeric"
          pattern="\d{4}"
          value={senderLast4}
          onChange={(v) => setSenderLast4(v.replace(/\D/g, '').slice(0, 4))}
          placeholder="1234"
        />
        <Inp label="TrxID" required minLength={6} maxLength={20} value={trxId} onChange={(v) => setTrxId(v.toUpperCase())} />
        <button type="submit" className="b1">
          <Icon name="card" /> {T('TrxID জমা দিন', 'Submit TrxID')}
        </button>
      </form>
      {payments.length > 0 && (
        <div>
          {payments.map((p) => (
            <div key={p.id} className="li">
              <div className="gr">
                <b>{p.trxId}</b>
                <div className="mu sm">
                  {p.method} · ৳{p.amountBdt} · {T(`${p.durationDays} দিন`, `${p.durationDays} days`)}
                </div>
              </div>
              <span className={status[p.status][0]}>{status[p.status][1]}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
