import { useState, type FormEvent } from 'react';
import type { PublicUser } from '../../../shared/types';
import type { Lang } from '../i18n';
import { api, ApiError } from '../lib/api';
import { errorText } from '../lib/format';
import { Inp, Seg } from './fields';
import { Icon } from './Icon';

interface AuthGateProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  user: PublicUser | null;
  onAuthenticated: (user: PublicUser) => void;
  onLogout: () => void;
  /** Only passed on a device last used by an approved member. */
  onEnterOfflineMode?: () => void;
}

export function AuthGate({ lang, onChangeLang, user, onAuthenticated, onLogout, onEnterOfflineMode }: AuthGateProps) {
  const T = (bn: string, en: string) => (lang === 'bn' ? bn : en);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Null until the server asks for the second step
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await api.register({ email, password, name, phone: phone || undefined })
          : await api.login({ email, password, code: code ?? undefined });
      onAuthenticated(res.user);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CODE_REQUIRED') setCode('');
      else setError(errorText(err, T));
    } finally {
      setSubmitting(false);
    }
  }

  const waiting = user && user.status !== 'approved' ? user : null;
  const pending = waiting?.status === 'pending';

  return (
    <div className="rr">
      <div className="auth">
        <div className="row sb">
          <div className="brand">
            <span className="mark">
              <Icon name="train" />
            </span>
            RAR Rail
          </div>
          <button
            type="button"
            className="ib"
            onClick={() => onChangeLang(lang === 'bn' ? 'en' : 'bn')}
            aria-label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}
          >
            {lang === 'bn' ? 'EN' : 'বাং'}
          </button>
        </div>

        {waiting ? (
          <section className="card">
            <div className="row">
              <span className={pending ? 'tag a' : 'tag r'}>
                <Icon name={pending ? 'timer' : 'ban'} size={15} />{' '}
                {pending ? T('অপেক্ষায়', 'Pending') : T('স্থগিত', 'Suspended')}
              </span>
            </div>
            <h1>
              {pending
                ? T('অনুমোদনের অপেক্ষায় আছে', 'Waiting for approval')
                : T('অ্যাকাউন্ট এখন বন্ধ আছে', 'This account is not active')}
            </h1>
            <p className="mu">
              {pending
                ? T(
                    'রেজিস্ট্রেশন জমা হয়েছে। অ্যাডমিন অনুমোদন দিলে সব feature চালু হবে।',
                    'Your registration was received. Everything opens once the admin approves it.',
                  )
                : T('আবার চালু করতে অ্যাডমিনের সাথে যোগাযোগ করুন।', 'Please contact the admin to get access again.')}
            </p>
            <div className="kv">
              <div>
                <span>{T('নাম', 'Name')}</span>
                <b>{waiting.name}</b>
              </div>
              <div>
                <span>{T('ইমেইল', 'Email')}</span>
                <b>{waiting.email}</b>
              </div>
            </div>
            <button type="button" className="b1" onClick={() => window.location.reload()}>
              <Icon name="refresh" /> {T('স্ট্যাটাস রিফ্রেশ করুন', 'Check status')}
            </button>
            <button type="button" className="b3" onClick={onLogout}>
              {T('লগআউট', 'Sign out')}
            </button>
          </section>
        ) : (
          <section className="card">
            <div className="ph">
              <h1>{T('পরিবারের রেল সঙ্গী', "Your family's rail companion")}</h1>
              <p className="mu sm">
                {T(
                  'রেজিস্ট্রেশনের পর অ্যাডমিন অনুমোদন দিলে এলার্ট, sync আর গ্রুপ চালু হয়।',
                  'After you register, the admin approves you. Then alerts, sync and group plans open.',
                )}
              </p>
            </div>
            <Seg
              label={T('অ্যাকাউন্ট', 'Account')}
              value={mode}
              options={[
                ['login', T('লগইন', 'Sign in')],
                ['register', T('রেজিস্ট্রেশন', 'Register')],
              ]}
              onChange={(m) => {
                setMode(m);
                setCode(null);
                setError(null);
              }}
            />
            {error && (
              <div className="note r" role="alert">
                <Icon name="alert" />
                <div>{error}</div>
              </div>
            )}
            <form className="net" onSubmit={handleSubmit}>
              {mode === 'register' && (
                <>
                  <Inp label={T('পুরো নাম', 'Full name')} value={name} onChange={setName} required minLength={2} autoComplete="name" />
                  <Inp
                    label={T('মোবাইল নম্বর (ঐচ্ছিক)', 'Phone (optional)')}
                    value={phone}
                    onChange={setPhone}
                    type="tel"
                    autoComplete="tel"
                    placeholder="01XXXXXXXXX"
                  />
                </>
              )}
              <Inp label={T('ইমেইল', 'Email')} value={email} onChange={setEmail} type="email" required autoComplete="email" />
              <Inp
                label={T('পাসওয়ার্ড (8+ অক্ষর)', 'Password (8+ characters)')}
                value={password}
                onChange={setPassword}
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
              {code !== null && (
                <Inp
                  label={T('Authenticator app-এর code বা recovery code', 'Code from your authenticator app, or a recovery code')}
                  value={code}
                  onChange={setCode}
                  required
                  autoFocus
                  autoComplete="one-time-code"
                />
              )}
              <button type="submit" className="b1" disabled={submitting}>
                {submitting
                  ? T('অপেক্ষা করুন', 'Please wait')
                  : mode === 'register'
                    ? T('রেজিস্ট্রেশন জমা দিন', 'Submit registration')
                    : T('লগইন করুন', 'Sign in')}
              </button>
            </form>
          </section>
        )}

        {onEnterOfflineMode && (
          <button type="button" className="b2" onClick={onEnterOfflineMode}>
            <Icon name="offline" /> {T('অফলাইন প্ল্যানার ব্যবহার করুন', 'Use the offline planner')}
          </button>
        )}
      </div>
    </div>
  );
}
