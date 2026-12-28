import { useState, type FormEvent } from 'react';
import type { Translate } from '../i18n';
import { api } from '../lib/api';
import { errorText } from '../lib/format';
import { Gate, GateField } from './Gate';
import { Icon } from './Icon';

export function LockScreen({ T, email, onOpen, onLogout }: { T: Translate; email?: string; onOpen: () => void; onLogout: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.unlock(password);
      onOpen();
    } catch (err) {
      setError(errorText(err, T));
      setBusy(false);
    }
  }

  return (
    <Gate
      left={
        <>
          <h2>{T('পরিবারের রেল সঙ্গী', "Your family's rail companion")}</h2>
          <p>{T('আপনার ট্রিপ আর টিকিট নিরাপদে আছে।', 'Your trips and tickets are safe.')}</p>
        </>
      }
    >
      <section className="gate-box">
        <div className="ph">
          <h1>{T('App lock করা আছে', 'The app is locked')}</h1>
          <p className="mu">{T('খুলতে আপনার password দিন। এর জন্য ইন্টারনেট লাগবে।', 'Enter your password to open it. This needs the internet.')}</p>
        </div>
        {error && (
          <div className="note r" role="alert">
            <Icon name="alert" />
            <div>{error}</div>
          </div>
        )}
        <form onSubmit={submit}>
          {/* Lets a password manager pick the right account */}
          <input type="email" autoComplete="username" value={email ?? ''} readOnly hidden />
          <GateField T={T} icon="lock" label="Password" type="password" required autoFocus autoComplete="current-password" value={password} onChange={setPassword} />
          <button type="submit" className="b1" disabled={busy}>
            {busy ? <span className="spin" /> : <Icon name="key" />} {T('খুলুন', 'Unlock')}
          </button>
        </form>
        <button type="button" className="b2" onClick={onLogout}>
          {T('লগআউট করুন', 'Sign out')}
        </button>
      </section>
    </Gate>
  );
}
