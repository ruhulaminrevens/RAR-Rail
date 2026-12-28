import type { SeatPrefs } from '../../lib/seat-prefs';
import { coachOptions, type Option } from '../../lib/format';
import { useUi } from '../../lib/ui';
import type { TrainDefinition } from '../../../../shared/types';
import { Inp, Seg, Sel, Tgl } from '../fields';
import { Modal } from '../Modal';
import { Pick } from '../Pick';

interface Props {
  prefs: SeatPrefs;
  train: TrainDefinition | undefined;
  release: { date: string; time: string };
  onChange: (patch: Partial<SeatPrefs>) => void;
  onClose: () => void;
}

/** The choices most trips never need, in one window: how seats are matched, which coach, and how long to try. */
export function SeatRules({ prefs, train, release, onChange, onClose }: Props) {
  const { T } = useUi();
  const fewer: Option[] = [
    { value: 'pairs', label: T('4টি না মিললে 2+2 জোড়ায়', '2+2 in pairs when 4 are not free') },
    { value: '3', label: T('কমপক্ষে 3টি নেবে', 'Take at least 3') },
    { value: '2', label: T('কমপক্ষে 2টি, জোড়ায়', 'Take at least 2, as a pair') },
    { value: 'all', label: T('নেবে না, সব সিট লাগবে', 'No, every seat is needed') },
  ];
  const comfort = {
    strict: T('শুধু একই বা পাশের সারি। না মিললে নেবে না।', 'Only the same or the next row, otherwise nothing.'),
    balanced: T('আগে কাছের সারি, না পেলে একই বগিতে জোড়ায় জোড়ায়।', 'Close rows first, then pairs in the same coach.'),
    flexible: T('সিট পাওয়াই আগে, শেষে আলাদা সিটও নেবে।', 'Availability first, separate seats as a last step.'),
  }[prefs.comfort];

  return (
    <Modal title={T('সিটের নিয়ম', 'Seat rules')} onClose={onClose}>
      <div className="rules">
        <div className="net">
          <Seg
            label={T('কতটা কাছাকাছি', 'How close together')}
            value={prefs.comfort}
            options={[
              ['strict', 'Strict'],
              ['balanced', 'Balanced'],
              ['flexible', 'Flexible'],
            ]}
            onChange={(v) => onChange({ comfort: v })}
          />
          <p className="mu sm">{comfort}</p>
          <Sel label={T('একটা ID-তে কম সিট পেলে', 'If an ID finds fewer seats')} value={prefs.minSeats} options={fewer} onChange={(v) => onChange({ minSeats: v as SeatPrefs['minSeats'] })} />
          <Pick
            label={T('বগি', 'Coach')}
            placeholder="Auto"
            allowOther
            value={prefs.coach}
            options={[{ value: 'auto', label: T('Auto, সাধারণ বগি', 'Auto, regular coaches') }, ...coachOptions(train)]}
            onChange={(v) => onChange({ coach: v })}
          />
          <div className="g2">
            <Inp label={T('আগে দেখবে', 'Look first')} value={prefs.coachFirst} placeholder="GHA, UMA" onChange={(v) => onChange({ coachFirst: v.toUpperCase() })} />
            <Inp label={T('বাদ', 'Skip')} value={prefs.coachSkip} placeholder="TA" onChange={(v) => onChange({ coachSkip: v.toUpperCase() })} />
          </div>
          <Tgl label={T('XTR বগিও খুঁজবে', 'Search XTR coaches too')} hint={T('বাড়তি charge লাগতে পারে', 'May cost extra')} checked={prefs.xtr} onChange={(xtr) => onChange({ xtr })} />
        </div>
        <div className="net">
          <div className="g2">
            <Inp label={T('Run-এর তারিখ', 'Run date')} type="date" value={prefs.releaseDate || release.date} onChange={(v) => onChange({ releaseDate: v })} />
            <Inp label={T('সময়', 'Time')} type="time" value={prefs.releaseDate ? prefs.releaseTime : release.time} onChange={(v) => onChange({ releaseTime: v, releaseDate: prefs.releaseDate || release.date })} />
          </div>
          <Tgl label="Auto Retry" hint={T('সিট না পেলে নিজে আবার খোঁজে। সিট ধরা হলে আর নয়', 'Searches again by itself, never after a seat is held')} checked={prefs.retry} onChange={(retry) => onChange({ retry })} />
          {prefs.retry && (
            <div className="g2">
              <Sel
                label={T('কতক্ষণ পরপর', 'Every')}
                value={prefs.retryEvery}
                options={['2', '3', '5', '10'].map((s) => ({ value: s, label: T(`${s} সেকেন্ড`, `${s} seconds`) }))}
                onChange={(v) => onChange({ retryEvery: v as SeatPrefs['retryEvery'] })}
              />
              <Sel
                label={T('সর্বোচ্চ', 'For')}
                value={prefs.retryLimit}
                options={[
                  ...['10', '30', '60'].map((m) => ({ value: m, label: T(`${m} মিনিট`, `${m} minutes`) })),
                  { value: '0', label: T('Stop চাপা পর্যন্ত', 'Until Stop') },
                ]}
                onChange={(v) => onChange({ retryLimit: v as SeatPrefs['retryLimit'] })}
              />
            </div>
          )}
          <Tgl label={T('ফল এলে শব্দ', 'Sound with the result')} checked={prefs.sound} onChange={(sound) => onChange({ sound })} />
          <p className="mu sm">
            {T(
              'Auto Continue সবসময় চালু: সব সিট মিললে Continue একবার চাপে। Disclaimer-এর I AGREE আপনি শর্ত পড়ে extension-এর panel থেকে নিজে চালু করবেন।',
              'Auto Continue is always on: it presses Continue once when every seat matches. Turn on I AGREE for the disclaimer yourself in the extension panel, after reading the terms.',
            )}
          </p>
        </div>
      </div>
      <button type="button" className="b1 wide" onClick={onClose}>
        {T('ঠিক আছে', 'Done')}
      </button>
    </Modal>
  );
}
