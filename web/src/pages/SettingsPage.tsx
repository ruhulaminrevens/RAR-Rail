import { useState, type FormEvent } from 'react';
import { DATASET_REVISION } from '../../../shared/br-data';
import type { PublicUser } from '../../../shared/types';
import type { Lang } from '../i18n';
import { api } from '../lib/api';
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

  async function handleSaveTelegram(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!user) return;
    try {
      const res = await api.linkTelegram(chatId.trim() || null);
      onUserUpdated({ ...user, telegramChatId: res.telegramChatId });
      setMsg(
        lang === 'bn'
          ? '✅ Telegram Chat ID সেভ হয়েছে! এখন ড্রপ স্নাইপার অ্যালার্ট আপনার Telegram-এ যাবে।'
          : '✅ Telegram Chat ID saved! Ticket Drop Sniper alerts will deliver to your Telegram.',
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to link Telegram.');
    }
  }

  return (
    <>
      <section className="card">
        <h1 className="section-title" style={{ marginBottom: '14px' }}>
          ⚙️ {lang === 'bn' ? 'সেটিংস ও পছন্দসমূহ' : 'Settings & Preferences'}
        </h1>

        <div className="grid-2">
          {/* Language */}
          <div className="card-subtle">
            <strong>🌐 {lang === 'bn' ? 'ভাষা (Language)' : 'Language'}</strong>
            <div className="row-actions" style={{ marginTop: '10px' }}>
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
            <strong>🎨 {lang === 'bn' ? 'থিম (Appearance)' : 'Color Scheme'}</strong>
            <div className="row-actions" style={{ marginTop: '10px' }}>
              {(['system', 'light', 'dark'] as ColorSchemePref[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`btn btn-sm ${theme === opt ? 'btn-primary' : ''}`}
                  onClick={() => onChangeTheme(opt)}
                >
                  {opt === 'system'
                    ? lang === 'bn'
                      ? 'সিস্টেম (Auto)'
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
          ✈️ {lang === 'bn' ? 'Telegram বট ও Mini App সংযোগ' : 'Telegram Bot & Mini App Integration'}
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          {lang === 'bn'
            ? 'PC বন্ধ থাকলেও ২৪/৭ সকাল ৮টা / দুপুর ২টার টিকিট ড্রপ অ্যালার্ট পেতে আপনার Telegram Chat ID লিংক করুন (Telegram-এ @userinfobot-এ /start পাঠিয়ে আপনার numeric ID পাবেন)।'
            : 'Link your numeric Telegram Chat ID to receive 24/7 Ticket Drop Sniper alerts even when your PC is off.'}
        </p>

        {user && !offlineMode ? (
          <form onSubmit={handleSaveTelegram} className="row-actions">
            <input
              className="input"
              style={{ maxWidth: '280px' }}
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
            <span>ℹ️</span>
            <span>{msg}</span>
          </div>
        )}
      </section>

      {/* Account & System Status */}
      <section className="card">
        <h2 className="section-title" style={{ marginBottom: '10px' }}>
          📋 {lang === 'bn' ? 'অ্যাকাউন্ট ও সিস্টেম তথ্য' : 'Account & System Info'}
        </h2>
        <div className="card-subtle" style={{ fontSize: '0.86rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div>Domain: <strong className="mono">https://rail.freebangla.com</strong></div>
          <div>Timetable Revision: <span className="mono">{DATASET_REVISION}</span></div>
          <div>
            Account:{' '}
            {user ? (
              <strong>
                {user.name} ({user.email}) · {user.role} · {user.planTier}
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
