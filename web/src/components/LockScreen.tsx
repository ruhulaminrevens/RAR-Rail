import { useState, type FormEvent } from 'react';
import type { Translate } from '../i18n';
import { api } from '../lib/api';
import { errorText } from '../lib/format';
import { Inp } from './fields';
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
    <div className="rr">
      <div className="auth">
        <div className="brand">
          <span className="mark">
            <Icon name="train" />
          </span>
          RAR Rail
        </div>
        <section className="card">
          <div className="ph">
            <h1>{T('App lock করা আছে', 'The app is locked')}</h1>
            <p className="mu sm">{T('খুলতে আপনার password দিন। এর জন্য ইন্টারনেট লাগবে।', 'Enter your password to open it. This needs the internet.')}</p>
          </div>
          {error && (
            <div className="note r" role="alert">
              <Icon name="alert" />
              <div>{error}</div>
            </div>
          )}
          <form className="net" onSubmit={submit}>
            {/* Lets a password manager pick the right account */}
            <input type="email" autoComplete="username" value={email ?? ''} readOnly hidden />
            <Inp label="Password" type="password" required autoFocus autoComplete="current-password" value={password} onChange={setPassword} />
            <button type="submit" className="b1" disabled={busy}>
              <Icon name="lock" /> {T('খুলুন', 'Unlock')}
            </button>
          </form>
          <button type="button" className="b3" onClick={onLogout}>
            {T('লগআউট করুন', 'Sign out')}
          </button>
        </section>
      </div>
    </div>
  );
}
