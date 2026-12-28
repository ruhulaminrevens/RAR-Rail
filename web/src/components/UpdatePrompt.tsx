import { useState } from 'react';
import type { Translate } from '../i18n';
import { useUpdateReady } from '../lib/app-update';
import { Icon } from './Icon';

/** Offers the new version. It never reloads by itself: someone may be in the middle of booking. */
export function UpdatePrompt({ T }: { T: Translate }) {
  const ready = useUpdateReady();
  const [later, setLater] = useState(false);
  const show = ready && !later;
  return (
    <div className={show ? 'upd' : undefined} role="status">
      {show && (
        <>
          <span className="mark">
            <Icon name="refresh" />
          </span>
          <div className="gr">
            <b>{T('নতুন version এসেছে', 'A new version is here')}</b>
            <div className="mu sm">{T('App একবার reload হবে।', 'The app reloads once.')}</div>
          </div>
          <button type="button" className="b1" onClick={() => window.location.reload()}>
            {T('আপডেট করুন', 'Update')}
          </button>
          <button type="button" className="b3" onClick={() => setLater(true)} aria-label={T('পরে করব', 'Later')}>
            <Icon name="x" />
          </button>
        </>
      )}
    </div>
  );
}
