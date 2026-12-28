import { useState, type FormEvent } from 'react';
import type { PublicUser } from '../../../shared/types';
import { Icon } from './Icon';
import { COPY, type Lang } from '../i18n';
import { api, ApiError } from '../lib/api';

interface AuthGateProps {
  lang: Lang;
  user: PublicUser | null;
  onAuthenticated: (user: PublicUser) => void;
  onLogout: () => void;
  /** Only passed on a device last used by an approved member. */
  onEnterOfflineMode?: () => void;
}

export function AuthGate({
  lang,
  user,
  onAuthenticated,
  onLogout,
  onEnterOfflineMode,
}: AuthGateProps) {
  const t = COPY[lang];
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Logged in, but waiting for Admin Approval or Suspended
  if (user && user.status !== 'approved') {
    const isPending = user.status === 'pending';
    return (
      <div className="auth-wrap">
        <section className="card auth-card">
          <div className="brand-lockup">
            <div className="brand-mark"><Icon name="train" size={20} /></div>
            <div>
              <h1 className="brand-title">{t.appName}</h1>
              <p className="brand-sub">{t.appSubtitle}</p>
            </div>
          </div>

          <div className={`notice-banner ${isPending ? 'notice-warning' : 'notice-critical'}`}>
            <Icon name={isPending ? 'timer' : 'ban'} />
            <div>
              <strong>
                {isPending
                  ? t.pendingTitle
                  : lang === 'bn'
                    ? 'অ্যাকাউন্ট স্থগিত / প্রত্যাখ্যাত'
                    : 'Account Suspended / Rejected'}
              </strong>
              <p className="muted" style={{ margin: '6px 0 0' }}>
                {isPending
                  ? t.pendingDesc
                  : lang === 'bn'
                    ? 'অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।'
                    : 'Please contact the administrator for access.'}
              </p>
            </div>
          </div>

          <div className="card-subtle" style={{ fontSize: '0.84rem' }}>
            <div>
              <strong>{user.name}</strong> ({user.email})
            </div>
            <div className="muted">
              Status: <span className="mono">{user.status.toUpperCase()}</span> · Tier:{' '}
              <span className="mono">{user.planTier}</span>
            </div>
          </div>

          <div className="row-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              <Icon name="refresh" size={16} /> {lang === 'bn' ? 'স্ট্যাটাস রিফ্রেশ করুন' : 'Check Approval Status'}
            </button>
            <button type="button" className="btn btn-danger" onClick={onLogout}>
              {t.signOut}
            </button>
          </div>
        </section>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await api.register({ email, password, name, phone: phone || undefined });
        onAuthenticated(res.user);
      } else {
        const res = await api.login({ email, password });
        onAuthenticated(res.user);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(
          lang === 'bn'
            ? 'সার্ভারে সংযোগ পাওয়া যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।'
            : 'Could not reach server. Check your connection and try again.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-wrap">
      <section className="card auth-card">
        <div className="brand-lockup">
          <div className="brand-mark"><Icon name="train" size={20} /></div>
          <div>
            <h1 className="brand-title">{t.appName}</h1>
            <p className="brand-sub">{t.appSubtitle}</p>
          </div>
        </div>

        <p className="muted" style={{ margin: 0 }}>
          {lang === 'bn'
            ? 'প্রথমবার রেজিস্ট্রেশনের পর অ্যাডমিন অনুমোদন করলে ক্লাউড সিঙ্ক, Telegram অ্যালার্ট ও ৮-সিট গ্রুপ ওয়ার-রুম চালু হবে।'
            : 'New accounts require Admin Approval before accessing synced family watches, Telegram alerts & Group Booking War-Room.'}
        </p>

        <div className="segmented">
          <button
            type="button"
            className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            {lang === 'bn' ? 'লগইন' : 'Sign In'}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            {lang === 'bn' ? 'নতুন রেজিস্ট্রেশন' : 'Register'}
          </button>
        </div>

        {error && (
          <div className="notice-banner notice-critical" role="alert">
            <Icon name="alert" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {mode === 'register' && (
            <>
              <div className="field">
                <label htmlFor="auth-name">{lang === 'bn' ? 'পুরো নাম' : 'Full Name'}</label>
                <input
                  id="auth-name"
                  className="input"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: রুহুল আমিন' : 'e.g. Ruhul Amin'}
                />
              </div>
              <div className="field">
                <label htmlFor="auth-phone">{lang === 'bn' ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Phone (optional)'}</label>
                <input
                  id="auth-phone"
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                />
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="auth-email">{lang === 'bn' ? 'ইমেইল' : 'Email'}</label>
            <input
              id="auth-email"
              type="email"
              className="input"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@freebangla.com"
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">{lang === 'bn' ? 'পাসওয়ার্ড (৮+ অক্ষর)' : 'Password (8+ chars)'}</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              required
              minLength={8}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? '...'
              : mode === 'register'
                ? lang === 'bn'
                  ? 'রেজিস্ট্রেশন জমা দিন'
                  : 'Submit Registration'
                : lang === 'bn'
                  ? 'লগইন করুন'
                  : 'Sign In'}
          </button>
        </form>

        {onEnterOfflineMode && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
            <button type="button" className="btn" style={{ width: '100%' }} onClick={onEnterOfflineMode}>
              <Icon name="offline" size={16} /> {t.offlineContinue}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
