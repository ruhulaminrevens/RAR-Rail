import { useEffect, useState, type FormEvent } from 'react';
import { DATASET_REVISION } from '../../../shared/br-data';
import type { BillingConfig, PaymentMethod, PaymentRequest, PublicUser } from '../../../shared/types';
import { AppDataCard } from '../components/AppDataCard';
import { Inp, Seg, Sel } from '../components/fields';
import { Icon } from '../components/Icon';
import { NotifyCard } from '../components/NotifyCard';
import type { Lang } from '../i18n';
import { api } from '../lib/api';
import { errorText, planName, roleName } from '../lib/format';
import type { ColorSchemePref } from '../lib/theme';
import { useUi } from '../lib/ui';

interface SettingsPageProps {
  onChangeLang: (lang: Lang) => void;
  theme: ColorSchemePref;
  onChangeTheme: (pref: ColorSchemePref) => void;
  onUserUpdated: (user: PublicUser) => void;
  onSync: () => Promise<boolean>;
  onLogout: () => void;
  onExitOfflineMode: () => void;
}

export function SettingsPage({ onChangeLang, theme, onChangeTheme, onUserUpdated, onSync, onLogout, onExitOfflineMode }: SettingsPageProps) {
  const { lang, T, user, online } = useUi();
  const [leaving, setLeaving] = useState(false);

  return (
    <>
      <div className="ph">
        <h1>{T('সেটিংস', 'Settings')}</h1>
      </div>
      <div className="cols ch">
        <div className="col">
          {user && online ? (
            <NotifyCard user={user} onUserUpdated={onUserUpdated} />
          ) : (
            <section className="card">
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
        </div>

        <div className="col">
          <section className="card">
            <h2>{T('দেখার ধরন', 'Appearance')}</h2>
            <Seg
              label={T('ভাষা', 'Language')}
              value={lang}
              options={[
                ['bn', 'বাংলা'],
                ['en', 'English'],
              ]}
              onChange={onChangeLang}
            />
            <Seg
              label={T('থিম', 'Theme')}
              value={theme}
              options={[
                ['light', T('লাইট', 'Light')],
                ['dark', T('ডার্ক', 'Dark')],
                ['system', T('সিস্টেম', 'System')],
              ]}
              onChange={onChangeTheme}
            />
          </section>

          {user && online && user.planTier !== 'family_free' && <ProCard user={user} />}

          <AppDataCard onSync={onSync} />

          <section className="card">
            <h2>{T('অ্যাকাউন্ট ও সিস্টেম', 'Account and system')}</h2>
            <div className="kv">
              {user && (
                <>
                  <Fact label={T('নাম', 'Name')} value={user.name} />
                  <Fact label={T('ইমেইল', 'Email')} value={user.email} wide />
                  <Fact label="Role" value={roleName(user.role, T)} />
                  <Fact
                    label={T('প্ল্যান', 'Plan')}
                    value={planName(user.planTier) + (user.planExpiresAt ? ` · ${user.planExpiresAt.slice(0, 10)}` : '')}
                  />
                  <Fact label={T('এলার্টের সীমা', 'Alert limit')} value={String(user.maxActiveWatches)} />
                </>
              )}
              <Fact label={T('সময়সূচির version', 'Timetable version')} value={DATASET_REVISION} />
              <Fact label="Domain" value="rail.freebangla.com" />
              <Fact label="Server" value={online ? T('সিঙ্ক আছে', 'Synced') : T('অফলাইন', 'Offline')} />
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
    </>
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
