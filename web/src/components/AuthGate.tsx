import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PublicUser } from '../../../shared/types';
import type { Lang } from '../i18n';
import { api, ApiError } from '../lib/api';
import { errorText } from '../lib/format';
import { Seg } from './fields';
import { Gate, GateField } from './Gate';
import { Icon } from './Icon';

type Mode = 'login' | 'register';
/** When the sweep of scene.css covers the whole card, so the forms change places unseen. */
const COVERED_MS = 430;
const SWEEP_MS = 1000;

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
  const [mode, setMode] = useState<Mode>('login');
  // The scene's side changes first, the form follows once it is covered
  const [side, setSide] = useState<Mode>('login');
  const [moved, setMoved] = useState(false);
  const sweep = useRef<number[]>([]);
  useEffect(() => () => sweep.current.forEach(clearTimeout), []);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Null until the server asks for the second step
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function switchTo(next: Mode) {
    if (next === side || sweep.current.length) return;
    const show = () => {
      setMode(next);
      setCode(null);
      setError(null);
    };
    setSide(next);
    setMoved(true);
    if (window.matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)').matches) {
      sweep.current = [window.setTimeout(show, COVERED_MS), window.setTimeout(() => (sweep.current = []), SWEEP_MS)];
    } else show();
  }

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

  const welcome = (
    <>
      <h2>{T('পরিবারের রেল সঙ্গী', "Your family's rail companion")}</h2>
      <p>{T('ট্রেনের সময়, সিট, টিকিট আর লাইভ ট্রেন, সব এক জায়গায়।', 'Train times, seats, tickets and live trains in one place.')}</p>
    </>
  );

  return (
    <Gate
      side={waiting || side === 'login' ? 'left' : 'right'}
      moved={moved}
      left={
        <>
          {welcome}
          {!waiting && (
            <button type="button" className="gate-go" onClick={() => switchTo('register')}>
              {T('নতুন অ্যাকাউন্ট খুলুন', 'Create an account')}
            </button>
          )}
        </>
      }
      right={
        <>
          <h2>{T('আগে থেকেই আছেন?', 'Already a member?')}</h2>
          <p>{T('আপনার ট্রিপ আর টিকিট আগের মতোই আছে।', 'Your trips and tickets are right where you left them.')}</p>
          <button type="button" className="gate-go" onClick={() => switchTo('login')}>
            {T('লগইন করুন', 'Sign in')}
          </button>
        </>
      }
      corner={
        <button
          type="button"
          className="ib"
          onClick={() => onChangeLang(lang === 'bn' ? 'en' : 'bn')}
          aria-label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}
        >
          {lang === 'bn' ? 'EN' : 'বাং'}
        </button>
      }
    >
      {waiting ? (
        <section className="gate-box">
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
          <button type="button" className="b2" onClick={onLogout}>
            {T('লগআউট', 'Sign out')}
          </button>
        </section>
      ) : (
        <section className={mode === 'login' ? 'gate-box' : 'gate-box at-left'} key={mode}>
          <div className="ph">
            <h1>{mode === 'login' ? T('স্বাগতম', 'Welcome') : T('নতুন অ্যাকাউন্ট', 'New account')}</h1>
            <p className="mu">
              {mode === 'login'
                ? T('আপনার অ্যাকাউন্টে লগইন করুন।', 'Sign in to your account.')
                : T('অ্যাডমিন অনুমোদন দিলেই সব feature চালু হবে।', 'Everything opens once the admin approves you.')}
            </p>
          </div>
          <div className="gate-seg">
            <Seg
              bare
              label={T('অ্যাকাউন্ট', 'Account')}
              value={mode}
              options={[
                ['login', T('লগইন', 'Sign in')],
                ['register', T('রেজিস্ট্রেশন', 'Register')],
              ]}
              onChange={switchTo}
            />
          </div>
          {error && (
            <div className="note r" role="alert">
              <Icon name="alert" />
              <div>{error}</div>
            </div>
          )}
          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <GateField T={T} icon="user" label={T('পুরো নাম', 'Full name')} value={name} onChange={setName} required minLength={2} autoComplete="name" />
                <GateField
                  T={T}
                  icon="phone"
                  label={T('মোবাইল নম্বর (ঐচ্ছিক)', 'Phone (optional)')}
                  value={phone}
                  onChange={setPhone}
                  type="tel"
                  autoComplete="tel"
                  placeholder="01XXXXXXXXX"
                />
              </>
            )}
            <GateField T={T} icon="mail" label={T('ইমেইল', 'Email')} value={email} onChange={setEmail} type="email" required autoComplete="email" />
            <GateField
              T={T}
              icon="lock"
              label={T('পাসওয়ার্ড (8+ অক্ষর)', 'Password (8+ characters)')}
              value={password}
              onChange={setPassword}
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
            {code !== null && (
              <GateField
                T={T}
                icon="key"
                label={T('Authenticator app-এর code বা recovery code', 'Code from your authenticator app, or a recovery code')}
                value={code}
                onChange={setCode}
                required
                autoFocus
                autoComplete="one-time-code"
              />
            )}
            <button type="submit" className="b1" disabled={submitting}>
              {submitting && <span className="spin" />}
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
        <button type="button" className="b2 gate-off" onClick={onEnterOfflineMode}>
          <Icon name="offline" /> {T('অফলাইন প্ল্যানার ব্যবহার করুন', 'Use the offline planner')}
        </button>
      )}
    </Gate>
  );
}
