import { useEffect, useRef } from 'react';
import { SEAT_CLASS_LABELS } from '../../../../shared/br-data';
import { locateCoachOnPlatform } from '../../../../shared/station-board';
import type { CoachPosition, TrainDefinition } from '../../../../shared/types';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';
import { Pick } from '../Pick';

/** Where one coach of a train stops on the platform. */
export function CoachGuide({ train, coachCode, onChange }: { train: TrainDefinition; coachCode: string; onChange: (code: string) => void }) {
  const { lang, T } = useUi();
  const location = locateCoachOnPlatform(train, coachCode);

  // Keep the chosen coach visible in the sideways strip, without moving the page itself
  const rakeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rake = rakeRef.current;
    const chosen = rake?.querySelector<HTMLElement>('.cc.on');
    if (rake && chosen) rake.scrollLeft = chosen.offsetLeft - rake.offsetLeft - (rake.clientWidth - chosen.offsetWidth) / 2;
  }, [train, coachCode]);

  function coachLabel(c: CoachPosition): string {
    const special: Partial<Record<CoachPosition['classCode'], string>> = {
      ENGINE: T('ইঞ্জিন', 'Engine'),
      POWER: T('পাওয়ার', 'Power'),
      DINING: T('খাবার', 'Dining'),
      GUARD: T('গার্ড', 'Guard'),
    };
    return special[c.classCode] ?? c.classCode;
  }

  function coachOption(c: CoachPosition) {
    const label = lang === 'bn' ? c.labelBn : c.classCode in SEAT_CLASS_LABELS ? SEAT_CLASS_LABELS[c.classCode as keyof typeof SEAT_CLASS_LABELS].en : coachLabel(c);
    return { value: c.code, label: `${c.code} · ${label}`, search: `${c.labelBn} ${c.classCode}` };
  }

  return (
    <section className="card">
      <div className="ph">
        <h2>{T('আপনার বগি কোথায় থামবে', 'Where your coach stops')}</h2>
        <p className="mu sm">{train.rakeType}</p>
      </div>
      <Pick
        allowOther
        label={T('আপনার বগি', 'Your coach')}
        placeholder={T('বগি বাছুন', 'Choose a coach')}
        value={coachCode}
        options={train.coaches.filter((c) => c.classCode !== 'ENGINE').map(coachOption)}
        onChange={onChange}
      />
      {train.coaches.length > 0 && (
        <div className="rake" ref={rakeRef}>
          {train.coaches.map((c) => {
            const engine = c.classCode === 'ENGINE';
            return (
              <button
                key={c.code}
                type="button"
                className={`cc${engine ? ' lo' : ''}${c.code === coachCode ? ' on' : ''}`}
                aria-pressed={c.code === coachCode}
                disabled={engine}
                style={engine ? { opacity: 1 } : undefined}
                onClick={() => onChange(c.code)}
              >
                <b>{engine ? coachLabel(c) : c.code}</b>
                {engine ? '' : coachLabel(c)}
              </button>
            );
          })}
        </div>
      )}
      {coachCode && !location && (
        <div className="note a">
          <Icon name="info" />
          <div>
            {T(
              `${coachCode} বগির জায়গা app-এর জানা নেই। স্টেশনের display বা coach-এর গায়ের লেখা দেখে নিন।`,
              `The app does not know where coach ${coachCode} stops. Check the station display or the letters on the coach.`,
            )}
          </div>
        </div>
      )}
      {location && (
        <>
          <div className="plat">
            <em style={{ left: `${10 + (location.positionFromEngine / Math.max(1, location.totalCoaches - 1)) * 80}%` }}>
              {location.coach.code}
            </em>
          </div>
          <div className="row sb sm mu">
            <span>{T('ইঞ্জিনের দিক', 'Engine end')}</span>
            <span>{T('প্ল্যাটফর্মের শেষ', 'Far end of the platform')}</span>
          </div>
          <div className="note g">
            <Icon name="pin" />
            <div>
              <b>
                {T(
                  `${location.coach.code} থামবে ${location.platformZoneBn}`,
                  `${location.coach.code} stops at: ${location.platformZoneEn}`,
                )}
              </b>
              <div>
                {T(
                  `ইঞ্জিন থেকে ${location.positionFromEngine} নম্বর, মোট ${location.totalCoaches}টি। কখনো ট্রেন উল্টো দিকে লাগে, ইঞ্জিনের দিক দেখে নিন।`,
                  `Number ${location.positionFromEngine} from the engine, ${location.totalCoaches} in total. Trains are sometimes reversed, so check which end the engine is on.`,
                )}
              </div>
              <div>
                {T(
                  'এটা বগির সাধারণ সাজানো। এই ট্রেনে আজ আলাদা হতে পারে।',
                  'This is the usual order of coaches. It can differ on this train today.',
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
