import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RUN_EXTENSION_VERSION, type RunStatus } from '../../../../shared/run-windows';
import type { IdPlan } from '../../lib/booking';
import { ownName, type Got, type RunStage } from '../../lib/family-run';
import type { SeatPrefs } from '../../lib/seat-prefs';
import type { FamilyRun } from '../../lib/use-family-run';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';
import { CoachMap } from './CoachMap';

interface Props {
  plans: IdPlan[];
  names: string[];
  run: FamilyRun;
  coach: string;
  /** Coaches of the chosen class. */
  coaches: string[];
  title: string;
  /** The parts of the way, one or two. Each is bought on its own. */
  legs: string[];
  prefs: SeatPrefs;
  portalUrl: string;
  /** When a Run set now would start, as text. Empty when tickets are on sale. */
  startsAt: string;
  /** The small window that stays above the railway windows. */
  floating: Window | null;
  onTitle: (title: string) => void;
  onCoach: (index: number, coach: string) => void;
  onName: (index: number, name: string) => void;
  onRules: () => void;
  onCopy: (plan: IdPlan) => void;
  onShare: (plan: IdPlan) => void;
  onLink: (index: number) => void;
  onAgain: (index: number) => void;
  onStop: () => void;
}

const ORDER: RunStage[] = ['ready', 'armed', 'searching', 'held', 'paid'];
/** Statuses where the window's own words tell the person what to do or what is happening. */
const WITH_MESSAGE: RunStatus[] = ['running', 'paused', 'user', 'failed'];

export function RunStep({ plans, names, run, coach, coaches, legs, title, prefs, portalUrl, startsAt, floating, onTitle, onCoach, onName, onRules, onCopy, onShare, onLink, onAgain, onStop }: Props) {
  const { lang, T, go, online } = useUi();
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  // The ID whose seats are being typed in by hand
  const [byHand, setByHand] = useState<number | null>(null);
  const status: Record<RunStatus, string> = {
    unlinked: T('Window যুক্ত নেই', 'Window not linked'),
    offline: T('Window বন্ধ', 'Window closed'),
    ready: T('প্রস্তুত', 'Ready'),
    user: T('আপনার কাজ বাকি', 'Needs you'),
    sending: T('পাঠানো হচ্ছে', 'Sending'),
    waiting: T(`${startsAt}-এ শুরু হবে`, `Starts at ${startsAt}`),
    missed: T('Window সাড়া দেয়নি', 'The window did not answer'),
    running: T('সিট খুঁজছে', 'Searching'),
    paused: T('বিরতিতে', 'Paused'),
    held: T('সিট ধরা হয়েছে', 'Seats held'),
    stopped: T('থামানো হয়েছে', 'Stopped'),
    failed: T('থেমে গেছে', 'Ended'),
    other: T('অন্য কাজে ব্যস্ত', 'Busy with something else'),
  };
  const checklist: Array<[string, string]> = [
    ['login', T('প্রতিটি window-তে সদস্য নিজে login করেছেন', 'Each member has signed in to their own window')],
    ['front', T('সব window পাশাপাশি খোলা, কোনোটা আড়ালে নেই', 'All windows are side by side, none hidden')],
    ['pay', T('OTP-র ফোন আর payment হাতের কাছে', 'Phones for OTP and payment are at hand')],
  ];
  const comfort = { strict: 'Strict', balanced: 'Balanced', flexible: 'Flexible' }[prefs.comfort];
  const waves = Math.max(...plans.map((p) => p.round)) + 1;
  const place = (got: Got) => [got.coach && T(`বগি ${got.coach}`, `coach ${got.coach}`), got.seats.length && T(`সিট ${got.seats.join(', ')}`, `seats ${got.seats.join(', ')}`)].filter(Boolean).join(', ');

  const heading = (i: number) => (run.runs[i].stage === 'paid' ? T('টিকিট হয়েছে', 'Ticket bought') : status[run.runs[i].status]);
  const detail = (i: number) => {
    const at = run.runs[i];
    const part = legs.length > 1 && at.stage !== 'paid' ? `${legs[at.leg]}: ` : '';
    if (at.stage === 'paid') return at.legs.map(place).filter(Boolean).join('; ');
    if (at.stage === 'held') return `${part}${place(at.legs[at.leg])}. ${T('এখন ওই window-তে OTP আর payment দিন', 'Now do the OTP and payment in that window')}`;
    if (WITH_MESSAGE.includes(at.status) && at.message) return at.message;
    if (at.want < plans[i].seats) return `${part}${place(at.legs[at.leg])}. ${T(`বাকি ${at.want} সিট`, `${at.want} seats left`)}`;
    const first = plans[i].coach || coach;
    return `${part}${first ? T(`আগে বগি ${first}`, `coach ${first} first`) : T('যেকোনো বগি', 'any coach')}`;
  };

  // One picture for each coach where the family has seats
  const leg = Math.min(...run.runs.map((r) => r.leg));
  const taken = [...new Set(run.runs.flatMap((r) => r.legs[leg].coach.split('/')).filter(Boolean))];

  return (
    <>
      <section className="card">
        {(taken.length ? taken : [coach]).map((code) => (
          <CoachMap key={code} coach={code} leg={leg} runs={run.runs} />
        ))}
        <div className="rule-l">
          <span className="gr">
            <b>{T('সিটের নিয়ম', 'Seat rules')}</b>
            <span className="mu sm">
              {comfort} · {prefs.coach === 'auto' ? T('যেকোনো বগি', 'any coach') : prefs.coach} ·{' '}
              {prefs.retry ? T(`${prefs.retryEvery} সেকেন্ড পরপর আবার খোঁজে`, `retries every ${prefs.retryEvery} seconds`) : T('একবারই খোঁজে', 'one search')}
            </span>
          </span>
          <button type="button" className="b2" onClick={onRules}>
            {T('বদলান', 'Change')}
          </button>
        </div>
      </section>

      <div className="row sb ids-h">
        <h2>{T(`${plans.length}টি ID একসাথে`, `${plans.length} ${plans.length === 1 ? 'ID' : 'IDs together'}`)}</h2>
        {waves > 1 && <span className="mu sm">{T(`একবারে 4টি, তাই ${waves} দফায়`, `Four at a time, so ${waves} rounds`)}</span>}
        {/* The name belongs to the saved plan, so it is asked before the first Run */}
        {!run.saved && (
          <input id="trip-name" className="idc-n" value={title} maxLength={60} placeholder={T('Trip-এর নাম', 'Trip name')} aria-label={T('Trip-এর নাম', 'Trip name')} onChange={(e) => onTitle(e.target.value)} />
        )}
      </div>
      {!online && <p className="note">{T('Internet আর login ছাড়া Run চলে না। Link পাঠানো আর হাতে লেখা চলবে।', 'A Run needs the internet and a signed-in account. Links and typing seats in still work.')}</p>}
      {online && !run.reached && <p className="note">{T('Server-এ পৌঁছানো যাচ্ছে না, তাই অবস্থা পুরোনো হতে পারে।', 'The server is not answering, so this may be out of date.')}</p>}
      <div className="ids">
        {plans.map((plan, i) => {
          const at = run.runs[i];
          const step = ORDER.indexOf(at.stage);
          return (
            <article key={plan.index} className={`idc p${i % 4} ${at.stage}`}>
              <div className="row">
                <Ring part={step / (ORDER.length - 1)} seats={plan.seats} done={at.stage === 'paid'} label={T(`${plan.seats} সিট`, `${plan.seats} ${plan.seats === 1 ? 'seat' : 'seats'}`)} />
                <div className="gr">
                  <input
                    id={`id-name-${i}`}
                    className="idc-n"
                    value={names[i] ?? ownName(run.slots[i])}
                    maxLength={40}
                    placeholder={T(`ID ${i + 1}, কার?`, `ID ${i + 1}, whose?`)}
                    aria-label={T(`ID ${i + 1} কার`, `Owner of ID ${i + 1}`)}
                    onChange={(e) => onName(i, e.target.value)}
                    onBlur={() => names[i]?.trim() && run.changeId(i, { assigneeName: names[i].trim() })}
                  />
                  <p className="idc-t">
                    <b role="status">{heading(i)}</b> <span className="mu sm">{detail(i)}</span>
                  </p>
                </div>
                {online && at.stage === 'ready' && !['unlinked', 'other'].includes(at.status) && (
                  <button type="button" className="ib" onClick={() => void run.unlink(i).catch(() => {})} aria-label={T(`ID ${i + 1}-এর window বিচ্ছিন্ন করুন`, `Disconnect the window of ID ${i + 1}`)} title={T('Window বিচ্ছিন্ন করুন', 'Disconnect the window')}>
                    <Icon name="x" size={18} />
                  </button>
                )}
              </div>
              {online && at.stage === 'ready' && at.status === 'unlinked' && byHand !== i && (
                <button type="button" className="b2" onClick={() => onLink(i)}>
                  <Icon name="puzzle" size={18} /> {T('Railway window যুক্ত করুন', 'Link the railway window')}
                </button>
              )}
              {at.stage === 'held' ? (
                <div className="row">
                  <button type="button" className="b1 gr" onClick={() => void run.paid(i)}>
                    <Icon name="check" size={18} /> {T('Payment হয়েছে', 'Paid')}
                  </button>
                  <button type="button" className="ib" onClick={() => onAgain(i)} aria-label={T(`ID ${i + 1}-তে আবার খুঁজুন`, `Search again with ID ${i + 1}`)} title={T('আবার খুঁজুন', 'Search again')}>
                    <Icon name="refresh" size={18} />
                  </button>
                </div>
              ) : at.stage === 'paid' ? (
                <span className="stamp">{T('টিকিট হয়েছে', 'Bought')}</span>
              ) : byHand === i ? (
                <ByHand
                  id={i}
                  coach={plan.coach || coach}
                  onCancel={() => setByHand(null)}
                  onSave={(c, seats) => {
                    void run.buy(i, { coach: c, seats });
                    setByHand(null);
                  }}
                />
              ) : (
                <div className="idc-b">
                  <select id={`id-coach-${i}`} className="in gr" value={plan.coach} aria-label={T(`ID ${i + 1} আগে কোন বগিতে খুঁজবে`, `Coach that ID ${i + 1} looks in first`)} onChange={(e) => onCoach(i, e.target.value)}>
                    {!coaches.includes(plan.coach) && <option value={plan.coach}>{T('যেকোনো বগি', 'Any coach')}</option>}
                    {coaches.map((c) => (
                      <option key={c} value={c}>
                        {T(`বগি ${c}`, `Coach ${c}`)}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="ib" onClick={() => onCopy(plan)} aria-label={T(`ID ${i + 1}-এর link copy`, `Copy the link of ID ${i + 1}`)} title="Link copy">
                    <Icon name="file" size={18} />
                  </button>
                  <button type="button" className="ib" onClick={() => onShare(plan)} aria-label={T(`ID ${i + 1}-এর link WhatsApp-এ`, `Send the link of ID ${i + 1} on WhatsApp`)} title="WhatsApp">
                    <Icon name="whatsapp" size={18} />
                  </button>
                  <a className="ib" href={portalUrl} target="_blank" rel="noopener noreferrer" aria-label={T('অফিশিয়াল পোর্টাল', 'Official portal')} title={T('পোর্টাল', 'Portal')}>
                    <Icon name="external" size={18} />
                  </a>
                  <button type="button" className="ib" onClick={() => setByHand(i)} aria-label={T(`ID ${i + 1} হাতে কেনা হয়েছে`, `ID ${i + 1} was bought by hand`)} title={T('হাতে কেনা হয়েছে', 'Bought by hand')}>
                    <Icon name="edit" size={18} />
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <section className="card">
        <div className="row sb">
          <h2>{T('Run-এর আগে মিলিয়ে নিন', 'Before you run')}</h2>
          <button type="button" className="b3" onClick={() => go('settings')}>
            <Icon name="puzzle" size={18} /> Extension
          </button>
        </div>
        <div className="chk">
          {checklist.map(([key, text]) => (
            <label key={key}>
              <input id={`check-${key}`} type="checkbox" checked={checks[key] ?? false} onChange={(e) => setChecks({ ...checks, [key]: e.target.checked })} />
              {text}
            </label>
          ))}
        </div>
        {online && run.runs.some((r) => r.status === 'unlinked' && r.stage === 'ready') && (
          <p className="sm">
            {T(
              `প্রতিটি ID-র জন্য আলাদা Chrome profile-এ extension ${RUN_EXTENSION_VERSION} বা নতুন লাগবে। Window যুক্ত করা একবারই।`,
              `Each ID needs its own Chrome profile with extension ${RUN_EXTENSION_VERSION} or newer. A window is linked only once.`,
            )}
          </p>
        )}
        <p className="mu sm">
          {T(
            'Login, OTP, CAPTCHA, যাত্রীর তথ্য আর payment সবসময় আপনি নিজে করবেন। শুধু পরিবারের নিজের ID, তাঁদের সম্মতিতে। সিট পাওয়ার নিশ্চয়তা নেই, আর এক PC থেকে কয়েকটি ID চালালে পোর্টাল আটকাতে পারে।',
            "You always do login, OTP, CAPTCHA, passenger details and payment yourself. Use only your family's own IDs, with their consent. Seats are not guaranteed, and the portal may block several IDs from one PC.",
          )}
        </p>
      </section>
      {floating && (
        <Floating to={floating}>
          <div className="rr run-float" lang={lang}>
            <ul className="lids">
              {plans.map((plan, i) => (
                <li key={plan.index}>
                  <div className="gr">
                    <b>
                      {names[i] || ownName(run.slots[i]) || `ID ${i + 1}`}: {heading(i)}
                    </b>
                    <div className="mu sm run-msg">{detail(i)}</div>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className="b2" disabled={!run.runs.some((r) => r.stage === 'searching' || r.stage === 'armed')} onClick={onStop}>
              <Icon name="stop" size={18} /> {T('সব থামান', 'Stop all')}
            </button>
          </div>
        </Floating>
      )}
    </>
  );
}

/** Draws into the small window, which has the same colours and theme as the page. */
function Floating({ to, children }: { to: Window; children: React.ReactNode }) {
  useEffect(() => {
    to.document.documentElement.dataset.look = document.documentElement.dataset.look;
  }, [to]);
  return createPortal(children, to.document.body);
}

/** How far one ID is, drawn around its number of seats. It turns while the search runs. */
function Ring({ part, seats, done, label }: { part: number; seats: number; done: boolean; label: string }) {
  return (
    <span className="idc-r" role="img" aria-label={label} style={{ '--p': part } as React.CSSProperties}>
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" />
        <circle cx="24" cy="24" r="21" pathLength="1" />
      </svg>
      <b>{done ? <Icon name="check" size={22} /> : seats}</b>
    </span>
  );
}

/** Seats that were bought on the portal without a run. */
function ByHand({ id, coach, onSave, onCancel }: { id: number; coach: string; onSave: (coach: string, seats: number[]) => void; onCancel: () => void }) {
  const { T } = useUi();
  const [at, setAt] = useState(coach);
  const [text, setText] = useState('');
  const seats = [...text.matchAll(/\d+/g)].map(Number);
  return (
    <form
      className="idc-b"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(at.trim().toUpperCase(), seats);
      }}
    >
      <input id={`hand-coach-${id}`} className="in idc-c" value={at} maxLength={8} aria-label={T('বগি', 'Coach')} onChange={(e) => setAt(e.target.value)} />
      <input id={`hand-seats-${id}`} className="in gr" value={text} autoFocus placeholder={T('সিট 26, 27', 'Seats 26, 27')} aria-label={T('সিট নম্বর', 'Seat numbers')} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="ib" disabled={!at.trim() || seats.length === 0} aria-label={T('কেনা হয়েছে', 'Bought')}>
        <Icon name="check" size={18} />
      </button>
      <button type="button" className="ib" onClick={onCancel} aria-label={T('বাতিল', 'Cancel')}>
        <Icon name="x" size={18} />
      </button>
    </form>
  );
}
