import type { IdRun } from '../../lib/family-run';
import { useUi } from '../../lib/ui';

const COLUMNS = 11;
const ROWS = 5;

/** The coach from above: two seats, the aisle, three seats. Each ID's held seats have that ID's colour. */
export function CoachMap({ coach, leg, runs }: { coach: string; leg: number; runs: IdRun[] }) {
  const { T } = useUi();
  const owner = new Map<number, number>();
  runs.forEach((run, i) => {
    const got = run.legs[leg];
    if (got?.coach.split('/').includes(coach)) got.seats.forEach((seat) => owner.set(seat, i));
  });
  const busy = runs.some((r) => r.stage === 'searching');
  const list = [...owner.keys()].join(', ');
  return (
    <figure className={busy ? 'smap busy' : 'smap'}>
      <div className="smap-b" role="img" aria-label={list ? T(`বগি ${coach}, ধরা সিট ${list}`, `Coach ${coach}, held seats ${list}`) : T(`বগি ${coach}-এর সিট ম্যাপ`, `Seat map of coach ${coach}`)}>
        {Array.from({ length: COLUMNS }, (_, c) => (
          <div key={c}>
            {Array.from({ length: ROWS }, (__, r) => {
              const seat = c * ROWS + r + 1;
              const id = owner.get(seat);
              return (
                <i key={r} style={id === undefined ? undefined : ({ '--d': seat % ROWS } as React.CSSProperties)} className={id === undefined ? '' : `p p${id % 4}`}>
                  {id === undefined ? '' : seat}
                </i>
              );
            })}
          </div>
        ))}
      </div>
      <figcaption className="sm">
        <b>{T(`বগি ${coach}`, `Coach ${coach}`)}</b>
        <span className="mu">{list ? T(`সিট ${list}`, `Seats ${list}`) : busy ? T('সিট খুঁজছে', 'Looking for seats') : T('আগে এই বগিতে দেখবে', 'Looks here first')}</span>
      </figcaption>
    </figure>
  );
}
