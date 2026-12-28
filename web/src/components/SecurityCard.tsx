import { useState, type FormEvent } from 'react';
import { MIN_NEW_PASSWORD, type AccountInfo } from '../../../shared/account';
import type { PublicUser } from '../../../shared/types';
import { api } from '../lib/api';
import { errorText } from '../lib/format';
import { LOCK_CHOICES, type Lock } from '../lib/lock';
import { useUi } from '../lib/ui';
import { CardHead } from './CardHead';
import { Inp } from './fields';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { SetRow } from './SetRow';

export const lockText = (minutes: number, T: (bn: string, en: string) => string): string =>
  minutes ? T(`${minutes} মিনিট`, `${minutes} min`) : T('বন্ধ', 'Off');

/** Password, two-step sign-in and the lock of this device. */
export function SecurityCard({
  user,
  account,
  lock,
  onAccountChange,
}: {
  user: PublicUser;
  account: AccountInfo | null;
  lock: Lock;
  onAccountChange: () => void;
}) {
  const { T } = useUi();
  const [open, setOpen] = useState<'password' | 'on' | 'off' | null>(null);
  const close = () => setOpen(null);
  const on = account?.twoFactor ?? false;

  return (
    <section className="card" id="set-security">
      <CardHead icon="shield" tone="r" title="Security" note={T('Password, 2-step verification আর auto-lock', 'Password, 2-step verification and auto-lock')} />
      <div className="sets">
        <SetRow title="Password" hint={T('বদলালে অন্য সব device থেকে logout হবে', 'Changing it signs out your other devices')}>
          <button type="button" className="b2" onClick={() => setOpen('password')}>
            <Icon name="key" /> {T('বদলান', 'Change')}
          </button>
        </SetRow>
        <SetRow
          title="2-step (2FA)"
          hint={
            on
              ? T(`চালু আছে। Recovery code বাকি ${account?.recoveryCodesLeft ?? 0}টি।`, `On. ${account?.recoveryCodesLeft ?? 0} recovery codes left.`)
              : T('Login-এ password-এর সাথে ফোনের 6 সংখ্যার code লাগবে', 'Sign-in also asks for a 6-digit code from your phone')
          }
        >
          <button type="button" className={on ? 'b2 rdx' : 'b1'} disabled={!account} onClick={() => setOpen(on ? 'off' : 'on')}>
            {on ? T('বন্ধ করুন', 'Turn off') : T('চালু করুন', 'Turn on')}
          </button>
        </SetRow>
        <SetRow
          title="Auto-lock"
          hint={T('ব্যবহার না করলে এই device lock হবে (Ctrl+Shift+L)। খুলতে ইন্টারনেট লাগবে।', 'Locks this device when idle. Shortcut: Ctrl+Shift+L. Unlocking needs the internet.')}
        >
          <select className="in" aria-label="Auto-lock" value={lock.minutes} onChange={(e) => lock.setMinutes(Number(e.target.value))}>
            {LOCK_CHOICES.map((m) => (
              <option key={m} value={m}>
                {lockText(m, T)}
              </option>
            ))}
          </select>
        </SetRow>
      </div>
      {open === 'password' && <PasswordModal user={user} onClose={close} />}
      {open === 'on' && <TurnOnModal onClose={close} onDone={onAccountChange} />}
      {open === 'off' && <TurnOffModal onClose={close} onDone={onAccountChange} />}
    </section>
  );
}

/** Runs one request of a form and keeps its error for display. */
function useSubmit() {
  const { T } = useUi();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = (work: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(errorText(err, T));
    } finally {
      setBusy(false);
    }
  };
  const note = error ? (
    <div className="note r" role="alert">
      <Icon name="alert" />
      <div>{error}</div>
    </div>
  ) : null;
  return { submit, busy, note };
}

function PasswordModal({ user, onClose }: { user: PublicUser; onClose: () => void }) {
  const { T, say } = useUi();
  const { submit, busy, note } = useSubmit();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  return (
    <Modal title={T('Password বদলান', 'Change password')} onClose={onClose}>
      {note}
      <form
        className="net"
        onSubmit={submit(async () => {
          await api.changePassword(current, next);
          onClose();
          say(T('Password বদলেছে। অন্য device-এ আবার login করতে হবে।', 'Password changed. Other devices have to sign in again.'));
        })}
      >
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <Inp label={T('এখনকার password', 'Current password')} type="password" required autoComplete="current-password" value={current} onChange={setCurrent} />
        <Inp
          label={T(`নতুন password (কমপক্ষে ${MIN_NEW_PASSWORD} অক্ষর)`, `New password (at least ${MIN_NEW_PASSWORD} characters)`)}
          type="password"
          required
          minLength={MIN_NEW_PASSWORD}
          autoComplete="new-password"
          value={next}
          onChange={setNext}
        />
        <button type="submit" className="b1" disabled={busy}>
          {T('Password বদলান', 'Change password')}
        </button>
      </form>
    </Modal>
  );
}

function TurnOnModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { T, say } = useUi();
  const { submit, busy, note } = useSubmit();
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState<{ secret: string; uri: string; qr: { size: number; path: string } } | null>(null);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  if (codes) {
    return (
      <Modal title={T('Recovery code রেখে দিন', 'Keep your recovery codes')} onClose={onClose}>
        <p className="sm">
          {T(
            '2FA চালু হয়েছে। ফোন হারালে এই code দিয়ে login করবেন। প্রতিটি একবারই চলে, আর এগুলো আর দেখানো হবে না।',
            '2FA is on. If you lose your phone, sign in with one of these. Each works once, and they are not shown again.',
          )}
        </p>
        <ul className="codes">
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <CopyButton onCopy={() => copy(codes.join('\n'))} />
        <button
          type="button"
          className="b1"
          onClick={() => {
            onClose();
            say(T('2FA চালু আছে।', '2FA is on.'));
          }}
        >
          {T('রেখেছি', 'I have saved them')}
        </button>
      </Modal>
    );
  }

  if (setup) {
    return (
      <Modal title={T('ফোনের app-এ যোগ করুন', 'Add it to your phone')} onClose={onClose}>
        <p className="sm">
          {T(
            'Google Authenticator বা এমন কোনো app দিয়ে QR scan করুন। এই ফোনেই app থাকলে নিচের button চাপুন।',
            'Scan the QR with Google Authenticator or a similar app. If that app is on this phone, use the button below.',
          )}
        </p>
        <svg className="qr" viewBox={`0 0 ${setup.qr.size} ${setup.qr.size}`} role="img" aria-label="QR code">
          <path d={setup.qr.path} />
        </svg>
        <a className="b2" href={setup.uri}>
          <Icon name="external" /> {T('Authenticator app খুলুন', 'Open the authenticator app')}
        </a>
        <p className="mu sm">
          {T('Scan না হলে এই key লিখুন:', 'Or type this key:')} <b className="key">{setup.secret.match(/.{4}/g)?.join(' ')}</b>
        </p>
        {note}
        <form
          className="net"
          onSubmit={submit(async () => {
            const res = await api.finishTwoFactor(code);
            onDone();
            setCodes(res.recoveryCodes);
          })}
        >
          <Inp
            label={T('App-এ দেখানো 6 সংখ্যার code', 'The 6-digit code in the app')}
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            value={code}
            onChange={(v) => setCode(v.replace(/\D/g, ''))}
          />
          <button type="submit" className="b1" disabled={busy}>
            {T('2FA চালু করুন', 'Turn on 2FA')}
          </button>
        </form>
      </Modal>
    );
  }

  return (
    <Modal title={T('2FA চালু করুন', 'Turn on 2FA')} onClose={onClose}>
      <p className="sm">{T('আগে আপনার password দিন।', 'First enter your password.')}</p>
      {note}
      <form
        className="net"
        onSubmit={submit(async () => {
          const res = await api.startTwoFactor(password);
          const { encode } = await import('uqr');
          const { data, size } = encode(res.uri, { ecc: 'M', border: 2 });
          const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
          setSetup({ ...res, qr: { size, path } });
        })}
      >
        <Inp label="Password" type="password" required autoComplete="current-password" value={password} onChange={setPassword} />
        <button type="submit" className="b1" disabled={busy}>
          {T('পরের ধাপ', 'Next')}
        </button>
      </form>
    </Modal>
  );
}

function TurnOffModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { T, say } = useUi();
  const { submit, busy, note } = useSubmit();
  const [code, setCode] = useState('');
  return (
    <Modal title={T('2FA বন্ধ করুন', 'Turn off 2FA')} onClose={onClose}>
      <p className="sm">{T('বন্ধ করলে login-এ শুধু password লাগবে।', 'Sign-in will then need only your password.')}</p>
      {note}
      <form
        className="net"
        onSubmit={submit(async () => {
          await api.turnOffTwoFactor(code);
          onDone();
          onClose();
          say(T('2FA বন্ধ হয়েছে।', '2FA is off.'));
        })}
      >
        <Inp label={T('App-এর code বা recovery code', 'App code or a recovery code')} required autoComplete="one-time-code" value={code} onChange={setCode} />
        <button type="submit" className="b2 rdx" disabled={busy}>
          {T('2FA বন্ধ করুন', 'Turn off 2FA')}
        </button>
      </form>
    </Modal>
  );
}

/** Says on the button itself whether the copy worked, because messages lie under an open window. */
export function CopyButton({ onCopy }: { onCopy: () => Promise<boolean> }) {
  const { T } = useUi();
  const [state, setState] = useState<'ready' | 'done' | 'failed'>('ready');
  return (
    <button type="button" className="b2" onClick={() => void onCopy().then((ok) => setState(ok ? 'done' : 'failed'))}>
      <Icon name={state === 'done' ? 'check' : 'file'} />
      {state === 'done' ? T('Copy হয়েছে', 'Copied') : state === 'failed' ? T('Copy হয়নি, লিখে রাখুন', 'Could not copy, write it down') : T('Copy করুন', 'Copy')}
    </button>
  );
}
