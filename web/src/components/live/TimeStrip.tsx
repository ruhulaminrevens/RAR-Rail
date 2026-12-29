import { REACH_MS, type MapClock } from '../../lib/map-clock';
import { clockAt } from '../../lib/format';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';

/** Plays the day on the map: drag to a time, or let it run. */
export function TimeStrip({ clock }: { clock: MapClock }) {
  const { T } = useUi();
  const { mode, shown } = clock;
  const present = Date.now();
  const away = mode === 'play' || mode === 'held';
  const share = ((shown - present + REACH_MS) / (2 * REACH_MS)) * 100;
  const time = clockAt(Math.floor(shown / 60_000) + 360);
  return (
    <div className="ts">
      <button type="button" className="ib" onClick={mode === 'play' ? clock.pause : clock.play} aria-label={mode === 'play' ? T('থামান', 'Pause') : T('সময় চালিয়ে দেখুন', 'Play the time')}>
        <Icon name={mode === 'play' ? 'pause' : 'play'} />
      </button>
      <span className="ts-r">
        <input
          type="range"
          min={-REACH_MS / 60_000}
          max={REACH_MS / 60_000}
          step={1}
          value={Math.round((shown - present) / 60_000)}
          onChange={(e) => clock.seek(Date.now() + Number(e.target.value) * 60_000)}
          aria-label={T('কোন সময়ের ট্রেন দেখবেন', 'Time to show trains at')}
          aria-valuetext={time}
          style={{ '--at': `${share}%` } as React.CSSProperties}
        />
      </span>
      <b className="num">{time}</b>
      <button type="button" className="b2" disabled={!away} onClick={clock.toNow}>
        {T('এখন', 'Now')}
      </button>
    </div>
  );
}
