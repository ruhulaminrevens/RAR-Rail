import { useEffect, useState, type FormEvent } from 'react';
import { DATASET_REVISION } from '../../../shared/br-data';
import type { BillingConfig, PaymentMethod, PaymentRequest, PublicUser } from '../../../shared/types';
import { Icon } from '../components/Icon';
import type { Lang } from '../i18n';
import { api, ApiError } from '../lib/api';
import type { ColorSchemePref } from '../lib/theme';

interface SettingsPageProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  theme: ColorSchemePref;
  onChangeTheme: (pref: ColorSchemePref) => void;
  user: PublicUser | null;
  offlineMode: boolean;
  onUserUpdated: (user: PublicUser) => void;
  onLogout: () => void;
  onExitOfflineMode: () => void;
}

export function SettingsPage({
  lang,
  onChangeLang,
  theme,
  onChangeTheme,
  user,
  offlineMode,
  onUserUpdated,
  onLogout,
  onExitOfflineMode,
}: SettingsPageProps) {
  const [chatId, setChatId] = useState(user?.telegramChatId ?? '');
  const [msg, setMsg] = useState<string | null>(null);

  // Feature-flagged Pro Subscription Billing
  const [billingCfg, setBillingCfg] = useState<BillingConfig | null>(null);
  const [myPayments, setMyPayments] = useState<PaymentRequest[]>([]);
  const [durationDays, setDurationDays] = useState<30 | 90 | 365>(30);
  const [method, setMethod] = useState<PaymentMethod>('bkash');
  const [senderLast4, setSenderLast4] = useState('');
  const [trxId, setTrxId] = useState('');
  const [billingMsg, setBillingMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user || offlineMode) return;
    api
      .getBillingConfig()
      .then((res) => setBillingCfg(res.config))
      .catch(() => {});
    api
      .getMyPayments()
      .then((res) => setMyPayments(res.payments))
      .catch(() => {});
  }, [user, offlineMode]);

  async function handleSaveTelegram(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!user) return;
    try {
      const res = await api.linkTelegram(chatId.trim() || null);
      onUserUpdated({ ...user, telegramChatId: res.telegramChatId });
      setMsg(
        lang === 'bn'
          ? 'Telegram Chat ID সেভ হয়েছে! এখন ড্রপ স্নাইপার অ্যালার্ট আপনার Telegram-এ যাবে।'
          : 'Telegram Chat ID saved! Ticket Drop Sniper alerts will deliver to your Telegram.',
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to link Telegram.');
    }
  }

  async function handleSubmitPayment(e: FormEvent) {
    e.preventDefault();
    setBillingMsg(null);
    try {
      const res = await api.submitPayment({ durationDays, method, senderLast4, trxId });
      setMyPayments((prev) => [res.payment, ...prev]);
      setSenderLast4('');
      setTrxId('');
      setBillingMsg(
        lang === 'bn'
          ? 'পেমেন্ট তথ্য জমা হয়েছে! অ্যাডমিন TrxID যাচাই করলেই আপনার Pro প্ল্যান চালু হয়ে যাবে।'
          : 'Payment submitted! Your Pro plan activates as soon as Admin verifies the TrxID.',
      );
    } catch (err) {
      setBillingMsg(err instanceof ApiError ? err.message : 'Payment submission failed.');
    }
  }

  const showBillingCard =
    Boolean(user && !offlineMode && billingCfg && (billingCfg.billingEnabled || user.role === 'admin')) &&
    user?.planTier !== 'family_free';

  return (
    <>
      <section className="card">
        <h1 className="section-title" style={{ marginBottom: '14px' }}>
          {lang === 'bn' ? 'সেটিংস ও পছন্দসমূহ' : 'Settings & Preferences'}
        </h1>

        <div className="grid-2">
          {/* Language */}
          <div className="card-subtle">
            <strong>{lang === 'bn' ? 'ভাষা' : 'Language'}</strong>
            <div className="segmented" style={{ marginTop: '10px' }}>
              <button
                type="button"
                className={`btn btn-sm ${lang === 'bn' ? 'btn-primary' : ''}`}
                onClick={() => onChangeLang('bn')}
              >
                বাংলা
              </button>
              <button
                type="button"
                className={`btn btn-sm ${lang === 'en' ? 'btn-primary' : ''}`}
                onClick={() => onChangeLang('en')}
              >
                English
              </button>
            </div>
          </div>

          {/* 3-State Color Scheme (Modern Web Guidance) */}
          <div className="card-subtle">
            <strong>{lang === 'bn' ? 'থিম' : 'Color Scheme'}</strong>
            <div className="segmented" style={{ marginTop: '10px' }}>
              {(['system', 'light', 'dark'] as ColorSchemePref[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`btn btn-sm ${theme === opt ? 'btn-primary' : ''}`}
                  onClick={() => onChangeTheme(opt)}
                >
                  {opt === 'system'
                    ? lang === 'bn'
                      ? 'সিস্টেম'
                      : 'System'
                    : opt === 'light'
                      ? lang === 'bn'
                        ? 'লাইট'
                        : 'Light'
                      : lang === 'bn'
                        ? 'ডার্ক'
                        : 'Dark'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Telegram Bot Linking */}
      <section className="card">
        <h2 className="section-title" style={{ marginBottom: '8px' }}>
          {lang === 'bn' ? 'Telegram বট ও Mini App সংযোগ' : 'Telegram Bot & Mini App Integration'}
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          {lang === 'bn'
            ? 'PC বন্ধ থাকলেও ২৪/৭ সকাল ৮টা / দুপুর ২টার টিকিট ড্রপ অ্যালার্ট পেতে আপনার Telegram Chat ID লিংক করুন (বটে /id পাঠালেই আপনার numeric ID পাবেন)।'
            : 'Link your numeric Telegram Chat ID to receive 24/7 Ticket Drop Sniper alerts even when your PC is off (send /id to the bot).'}
        </p>

        {user && !offlineMode ? (
          <form onSubmit={handleSaveTelegram} className="ask-form">
            <input
              className="input"
              aria-label="Telegram Chat ID"
              inputMode="numeric"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="e.g. 123456789"
            />
            <button type="submit" className="btn btn-primary">
              {lang === 'bn' ? 'লিংক সেভ করুন' : 'Save Telegram ID'}
            </button>
          </form>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onExitOfflineMode}>
            {lang === 'bn' ? 'ক্লাউড অ্যাকাউন্টে লগইন করুন' : 'Sign In to Cloud Account'}
          </button>
        )}

        {msg && (
          <div className="notice-banner notice-info" style={{ marginTop: '10px' }}>
            <Icon name="info" />
            <span>{msg}</span>
          </div>
        )}
      </section>

      {/* Feature-Flagged Pro Subscription Upgrade via bKash / Nagad / Rocket */}
      {showBillingCard && billingCfg && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="section-title">
                {lang === 'bn' ? 'Pro সাবস্ক্রিপশন আপগ্রেড (bKash / Nagad / Rocket)' : 'Upgrade to Pro (bKash / Nagad / Rocket)'}
              </h2>
              <p className="muted" style={{ margin: '2px 0 0' }}>
                {lang === 'bn'
                  ? '২৫টি অ্যাক্টিভ ড্রপ অ্যালার্ট, প্রায়োরিটি ৮-সিট গ্রুপ ওয়ার-রুম ও Telegram স্নাইপার।'
                  : '25 active drop alerts, priority 8-seat group war-room & Telegram drop sniper.'}
              </p>
            </div>
            <span className="badge badge-brand">Zero Gateway Fee</span>
          </div>

          <div className="card-subtle" style={{ marginBottom: '12px', fontSize: '0.86rem' }}>
            <div>
              <strong>{lang === 'bn' ? 'Send Money নম্বর:' : 'Send Money Numbers:'}</strong>
            </div>
            <div className="mono">
              bKash: {billingCfg.bkashNumber ?? 'Configured by Admin'} · Nagad:{' '}
              {billingCfg.nagadNumber ?? 'Configured by Admin'}
              {billingCfg.rocketNumber ? ` · Rocket: ${billingCfg.rocketNumber}` : ''}
            </div>
          </div>

          <form onSubmit={handleSubmitPayment} className="grid-2">
            <div className="field">
              <label htmlFor="b-plan">{lang === 'bn' ? 'প্যাকেজ' : 'Pro Plan'}</label>
              <select
                id="b-plan"
                className="select"
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value) as 30 | 90 | 365)}
              >
                {billingCfg.plans.map((p) => (
                  <option key={p.durationDays} value={p.durationDays}>
                    {lang === 'bn' ? p.labelBn : p.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="b-method">{lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}</label>
              <select
                id="b-method"
                className="select"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              >
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="b-last4">{lang === 'bn' ? 'যে নম্বর থেকে পাঠিয়েছেন (শেষ ৪ ডিজিট)' : 'Sender Last 4 Digits'}</label>
              <input
                id="b-last4"
                className="input mono"
                required
                pattern="\d{4}"
                maxLength={4}
                value={senderLast4}
                onChange={(e) => setSenderLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="1234"
              />
            </div>

            <div className="field">
              <label htmlFor="b-trx">Transaction ID (TrxID)</label>
              <input
                id="b-trx"
                className="input mono"
                required
                minLength={6}
                maxLength={20}
                value={trxId}
                onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                placeholder="e.g. BL78X9K2M1"
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary">
                <Icon name="card" size={16} /> {lang === 'bn' ? 'TrxID জমা দিন' : 'Submit TrxID for Verification'}
              </button>
            </div>
          </form>

          {billingMsg && (
            <div className="notice-banner notice-info" style={{ marginTop: '10px' }}>
              <Icon name="info" />
              <span>{billingMsg}</span>
            </div>
          )}

          {myPayments.length > 0 && (
            <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {myPayments.map((p) => (
                <div key={p.id} className="card-subtle row-actions" style={{ justifyContent: 'space-between', fontSize: '0.82rem' }}>
                  <span className="mono">
                    {p.method.toUpperCase()} · {p.trxId} · ৳{p.amountBdt} ({p.durationDays}d)
                  </span>
                  <span
                    className={`badge ${
                      p.status === 'approved' ? 'badge-brand' : p.status === 'pending' ? 'badge-warning' : 'badge-danger'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Account & System Status */}
      <section className="card">
        <h2 className="section-title" style={{ marginBottom: '10px' }}>
          {lang === 'bn' ? 'অ্যাকাউন্ট ও সিস্টেম তথ্য' : 'Account & System Info'}
        </h2>
        <div className="card-subtle" style={{ fontSize: '0.86rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div>Domain: <strong className="mono">https://rail.freebangla.com</strong></div>
          <div>Timetable Revision: <span className="mono">{DATASET_REVISION}</span></div>
          <div>
            Account:{' '}
            {user ? (
              <strong>
                {user.name} ({user.email}) · {user.role} · {user.planTier}
                {user.planExpiresAt ? ` (Exp: ${user.planExpiresAt.slice(0, 10)})` : ''}
              </strong>
            ) : (
              <span>Offline Planner Mode</span>
            )}
          </div>
        </div>
        {user && (
          <div style={{ marginTop: '12px' }}>
            <button type="button" className="btn btn-danger" onClick={onLogout}>
              {lang === 'bn' ? 'লগআউট করুন' : 'Sign Out'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
