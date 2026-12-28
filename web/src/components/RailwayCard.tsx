import { useEffect, useState } from 'react';
import type { RailwaySyncStatus } from '../../../shared/account';
import { TRAIN_BY_NUMBER } from '../../../shared/br-data';
import { api } from '../lib/api';
import { errorText, timeAgo, trainName } from '../lib/format';
import { refreshTimetable } from '../lib/timetable';
import { useUi } from '../lib/ui';
import { CardHead } from './CardHead';
import { Icon } from './Icon';
import { SetRow } from './SetRow';

/** What came in by itself from the official railway sites, and a button to fetch it at once. */
export function RailwayCard({ onSynced }: { onSynced: () => void }) {
  const { T, lang, say } = useUi();
  const [status, setStatus] = useState<RailwaySyncStatus | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.adminRailway().then(setStatus, () => {});
  }, []);

  async function fetchNow() {
    setBusy(true);
    try {
      let round = await api.adminRailwaySync();
      setStatus(round);
      const { since } = round;
      while (round.trains.left > 0) {
        const before = round.trains.left;
        round = await api.adminRailwaySync(since);
        setStatus(round);
        // The site stopped answering; the five-minute run tries again later
        if (round.trains.left >= before) break;
      }
      await refreshTimetable();
      onSynced();
      say(
        round.notices.error || round.trains.left > 0
          ? T('সব আনা যায়নি। Server পরে নিজে আবার চেষ্টা করবে।', 'Not everything came in. The server will try again later.')
          : T('নোটিশ আর সব ট্রেনের সময় মেলানো হয়েছে।', 'Notices and all train times are up to date.'),
      );
    } catch (err) {
      say(errorText(err, T));
    } finally {
      setBusy(false);
    }
  }

  const when = (part: { okAt: string | null; error: string | null } | undefined) =>
    !part?.okAt ? T('এখনো আনা হয়নি', 'Not fetched yet') : T(`শেষ মেলানো ${timeAgo(part.okAt, T)}`, `Last checked ${timeAgo(part.okAt, T)}`);
  const state = (part: { okAt: string | null; error: string | null } | undefined) => (
    <span className={`tag ${part?.error ? 'r' : part?.okAt ? 'g' : ''}`}>
      {part?.error ? T('সমস্যা', 'Problem') : part?.okAt ? T('চালু', 'On') : T('অপেক্ষায়', 'Waiting')}
    </span>
  );
  const nameOf = (number: string, name: string) => (TRAIN_BY_NUMBER[number] ? trainName(TRAIN_BY_NUMBER[number], lang) : name);
  const trains = status?.trains;
  const done = trains ? trains.total - trains.left : 0;

  return (
    <section className="card" id="admin-railway">
      <CardHead
        icon="refresh"
        tone="g"
        title={T('Official তথ্য', 'Official data')}
        note={T('Railway-র site থেকে নিজে নিজে আসে', 'Comes from the railway sites by itself')}
      />
      <div className="sets">
        <SetRow title={T('নোটিশ', 'Notices')} hint={`railway.gov.bd · ${T('2 ঘণ্টা পরপর', 'every 2 hours')} · ${when(status?.notices)}`}>
          {state(status?.notices)}
        </SetRow>
        <SetRow
          title={T('ট্রেন আর সময়সূচি', 'Trains and times')}
          hint={`${T(`e-ticket · ${trains?.total ?? '–'}টি ট্রেন, প্রতি রাতে`, `e-ticket · ${trains?.total ?? '–'} trains, every night`)} · ${when(trains)}`}
        >
          {state(trains)}
        </SetRow>
      </div>
      {trains && trains.changed.length > 0 && (
        <details className="fold">
          <summary>{T(`${trains.changed.length}টি ট্রেনের তথ্য বদলেছে`, `${trains.changed.length} trains changed`)}</summary>
          <ul className="log">
            {trains.changed.map((c) => (
              <li key={c.number}>
                <span className={`tag ${c.gone ? 'r' : 'a'}`}>{c.gone ? T('বন্ধ', 'Gone') : T('বদল', 'Changed')}</span>
                <span className="log-t">
                  <b>
                    {c.number} {nameOf(c.number, c.name)}
                  </b>
                </span>
                <span className="mu sm log-w">{timeAgo(c.at, T)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {trains && trains.problems.length > 0 && (
        <p className="mu sm">
          {T(
            `${trains.problems.map((p) => p.number).join(', ')}: official তথ্যে ভুল আছে, তাই আগের সময় রাখা হয়েছে।`,
            `${trains.problems.map((p) => p.number).join(', ')}: the official data has mistakes, so the earlier times stay.`,
          )}
        </p>
      )}
      <button type="button" className="b2" disabled={busy} onClick={() => void fetchNow()}>
        <Icon name="refresh" />{' '}
        {busy && trains ? T(`মেলানো হচ্ছে ${done}/${trains.total}`, `Checking ${done}/${trains.total}`) : T('এখনই আনুন', 'Fetch now')}
      </button>
    </section>
  );
}
