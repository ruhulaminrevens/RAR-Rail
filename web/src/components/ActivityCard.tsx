import { useCallback, useEffect, useState } from 'react';
import type { ActivityAction, ActivityEntry } from '../../../shared/account';
import { api } from '../lib/api';
import { errorText, timeAgo } from '../lib/format';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

const SHORT = 8;
const FULL = 50;

/** Sign-ins, security changes and admin work of the last 90 days. `version` changes when the admin did something. */
export function ActivityCard({ version }: { version: number }) {
  const { T, say } = useUi();
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null);
  const [more, setMore] = useState(false);
  const [full, setFull] = useState(false);

  const load = useCallback(async (limit: number, after?: ActivityEntry[]) => {
    try {
      const res = await api.adminActivity(limit, after?.at(-1)?.at);
      setEntries([...(after ?? []), ...res.entries]);
      setMore(res.more);
    } catch (err) {
      say(errorText(err, T));
    }
  }, []);

  useEffect(() => {
    void load(full ? FULL : SHORT);
  }, [load, full, version]);

  const names: Record<ActivityAction, [string, string]> = {
    register: ['a', T('রেজিস্ট্রেশন', 'Registered')],
    sign_in: ['b', T('লগইন', 'Signed in')],
    password_changed: ['a', T('Password বদল', 'Password changed')],
    password_reset: ['r', 'Password reset'],
    two_factor_on: ['g', T('2FA চালু', '2FA on')],
    two_factor_off: ['r', T('2FA বন্ধ', '2FA off')],
    signed_out_everywhere: ['r', T('সব device logout', 'Signed out')],
    member_changed: ['a', T('সদস্য বদল', 'Member changed')],
    notice_published: ['b', T('নোটিশ প্রকাশ', 'Notice published')],
    notice_toggled: ['b', T('নোটিশ বদল', 'Notice changed')],
    notice_imported: ['b', T('নতুন নোটিশ', 'Official notice')],
    timetable_changed: ['a', T('সময় বদল', 'Times changed')],
    payment_reviewed: ['g', T('পেমেন্ট যাচাই', 'Payment checked')],
  };

  return (
    <section className="card" id="admin-log">
      <div className="row">
        <h2 className="gr">{T('সাম্প্রতিক কাজ', 'Recent activity')}</h2>
        <button type="button" className="b3" aria-expanded={full} onClick={() => setFull((v) => !v)}>
          <Icon name="history" /> {full ? T('ছোট করুন', 'Show less') : T('পুরো log', 'Full log')}
        </button>
      </div>
      {entries?.length === 0 && <p className="mu">{T('এখনো কিছু হয়নি।', 'Nothing yet.')}</p>}
      <ul className="log">
        {entries?.map((e) => (
          <li key={e.id}>
            <span className={`tag ${names[e.action]?.[0] ?? ''}`}>{names[e.action]?.[1] ?? e.action}</span>
            <span className="log-t">
              <b>{e.subject}</b> {e.detail && <span className="mu sm">{e.detail}</span>}
            </span>
            <span className="mu sm log-w">
              {e.actor !== e.subject && `${e.actor} · `}
              {timeAgo(e.at, T)}
            </span>
          </li>
        ))}
      </ul>
      {full && more && entries && (
        <button type="button" className="b2" onClick={() => void load(FULL, entries)}>
          {T('আরও দেখুন', 'Show more')}
        </button>
      )}
    </section>
  );
}
