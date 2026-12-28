import { splitClock } from '../../../shared/clock';

/** A timetable time such as "16:30", shown as 4:30 with a small PM. */
export function Clock({ time }: { time: string | null | undefined }) {
  if (!time || !/^\d{1,2}:\d{2}$/.test(time)) return <>{time || '–'}</>;
  const { time: clock, half } = splitClock(time);
  return (
    <span className="ck">
      {clock} <small>{half}</small>
    </span>
  );
}
