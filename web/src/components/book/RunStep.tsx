import { useState } from 'react';
import type { IdPlan } from '../../lib/booking';
import type { FamilyRun, RunStage } from '../../lib/family-run';
import type { SeatPrefs } from '../../lib/seat-prefs';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';
import { CoachMap } from './CoachMap';

interface Props {
  plans: IdPlan[];
  names: string[];
  run: FamilyRun;
  coach: string;
  /** The parts of the way, one or two. Each is bought on its own. */
  legs: string[];
  prefs: SeatPrefs;
  portalUrl: string;
  onName: (index: number, name: string) => void;
  onRules: () => void;
  onCopy: (plan: IdPlan) => void;
  onShare: (plan: IdPlan) => void;
}

const ORDER: RunStage[] = ['ready', 'armed', 'searching', 'held', 'paid'];

export function RunStep({ plans, names, run, coach, legs, prefs, portalUrl, onName, onRules, onCopy, onShare }: Props) {
  const { T, go } = useUi();
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const stage: Record<RunStage, string> = {
    ready: T('প্রস্তুত', 'Ready'),
    armed: T('সময়ের অপেক্ষায়', 'Waiting for the time'),
    searching: T('সিট খুঁজছে', 'Searching'),
    held: T('সিট ধরা হয়েছে', 'Seats held'),
    paid: T('টিকিট হয়েছে', 'Ticket bought'),
    none: T('সিট মেলেনি', 'No seats'),
  };
  const checklist: Array<[string, string]> = [
    ['login', T('প্রতিটি window-তে সদস্য নিজে login করেছেন', 'Each member has signed in to their own window')],
    ['front', T('সব window পাশাপাশি খোলা, কোনোটা আড়ালে নেই', 'All windows are side by side, none hidden')],
    ['pay', T('OTP-র ফোন আর payment হাতের কাছে', 'Phones for OTP and payment are at hand')],
  ];
  const comfort = { strict: 'Strict', balanced: 'Balanced', flexible: 'Flexible' }[prefs.comfort];
  const waves = Math.max(...plans.map((p) => p.round)) + 1;

  return (
    <>
      <section className="card">
        <CoachMap coach={coach} runs={run.ids} />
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

      <div className="row sb wr">
        <h2>{T(`${plans.length}টি ID একসাথে`, `${plans.length} ${plans.length === 1 ? 'ID' : 'IDs together'}`)}</h2>
        {waves > 1 && <span className="mu sm">{T(`একবারে 4টি, তাই ${waves} দফায়`, `Four at a time, so ${waves} rounds`)}</span>}
      </div>
      <div className="ids">
        {plans.map((plan, i) => {
          const at = run.ids[i];
          const step = ORDER.indexOf(at.stage);
          return (
            <article key={plan.index} className={`idc p${i % 4} ${at.stage}`}>
              <div className="row">
                <input
                  id={`id-name-${i}`}
                  className="idc-n"
                  value={names[i] ?? ''}
                  maxLength={40}
                  placeholder={T(`ID ${i + 1}, কার?`, `ID ${i + 1}, whose?`)}
                  aria-label={T(`ID ${i + 1} কার`, `Owner of ID ${i + 1}`)}
                  onChange={(e) => onName(i, e.target.value)}
                />
                <b className="idc-s">{T(`${plan.seats} সিট`, `${plan.seats} ${plan.seats === 1 ? 'seat' : 'seats'}`)}</b>
              </div>
              <div className="idc-p" aria-hidden="true">
                {ORDER.slice(1).map((s, k) => (
                  <i key={s} className={k < step ? 'd' : ''} />
                ))}
              </div>
              <div className="idc-b">
                <span className="gr">
                  <b role="status">{stage[at.stage]}</b>
                  <span className="mu sm">
                    {at.seats.length > 0
                      ? T(`বগি ${at.coach}, সিট ${at.seats.join(', ')}`, `Coach ${at.coach}, seats ${at.seats.join(', ')}`)
                      : legs.length > 1
                        ? legs.join(T(', তারপর ', ', then '))
                        : T(`আগে বগি ${plan.coach || coach}`, `Coach ${plan.coach || coach} first`)}
                  </span>
                </span>
                {at.stage === 'held' ? (
                  <button type="button" className="b1" onClick={() => run.markPaid(i)}>
                    {T('Payment হয়েছে', 'Paid')}
                  </button>
                ) : at.stage === 'paid' ? (
                  <span className="good">
                    <Icon name="check" />
                  </span>
                ) : (
                  <span className="row">
                    <button type="button" className="ib" onClick={() => onCopy(plan)} aria-label={T(`ID ${i + 1}-এর link copy`, `Copy the link of ID ${i + 1}`)} title="Link copy">
                      <Icon name="file" size={18} />
                    </button>
                    <button type="button" className="ib" onClick={() => onShare(plan)} aria-label={T(`ID ${i + 1}-এর link WhatsApp-এ`, `Send the link of ID ${i + 1} on WhatsApp`)} title="WhatsApp">
                      <Icon name="whatsapp" size={18} />
                    </button>
                    <a className="ib" href={portalUrl} target="_blank" rel="noopener noreferrer" aria-label={T('অফিশিয়াল পোর্টাল', 'Official portal')} title={T('পোর্টাল', 'Portal')}>
                      <Icon name="external" size={18} />
                    </a>
                  </span>
                )}
              </div>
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
        <p className="mu sm">
          {T(
            'Login, OTP, CAPTCHA, যাত্রীর তথ্য আর payment সবসময় আপনি নিজে করবেন। শুধু পরিবারের নিজের ID, তাঁদের সম্মতিতে। সিট পাওয়ার নিশ্চয়তা নেই, আর এক PC থেকে কয়েকটি ID চালালে পোর্টাল আটকাতে পারে।',
            "You always do login, OTP, CAPTCHA, passenger details and payment yourself. Use only your family's own IDs, with their consent. Seats are not guaranteed, and the portal may block several IDs from one PC.",
          )}
        </p>
      </section>
    </>
  );
}
