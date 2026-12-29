import { useEffect, useRef } from 'react';
import { still } from '../../lib/motion';

const WINDOWS = [30, 50, 70, 90, 110, 130, 150];

/** A coach is 196 wide with a gap of 4, the engine is 210. All paint comes from the look (see looks.css). */
function TrainArt() {
  return (
    <svg className="hs-train" viewBox="0 0 1010 62" aria-hidden="true">
      {[0, 200, 400, 600].map((x) => (
        <g key={x} transform={`translate(${x})`}>
          <path className="t-roof" d="M8 4h180q6 0 7 6H1q1-6 7-6z" />
          <path className="t-body" d="M1 10h194v36q0 4-4 4H5q-4 0-4-4z" />
          <path className="t-line" d="M1 36h194v6H1z" />
          <path className="t-door" d="M8 14h13v36H8zM175 14h13v36h-13z" />
          {WINDOWS.map((w) => (
            <rect key={w} className="t-win" x={w} y="16" width="15" height="14" rx="2.5" />
          ))}
          <path className="t-under" d="M22 50h44v5H22zM130 50h44v5h-44zM76 50h44v4H76z" />
          {[31, 57, 139, 165].map((w) => (
            <circle key={w} className="t-under" cx={w} cy="56" r="5.5" />
          ))}
          <path className="t-under" d="M195 40h6v4h-6z" />
        </g>
      ))}
      <g transform="translate(800)">
        <path className="t-roof" d="M8 4h118q30 2 46 14H1Q2 4 8 4z" />
        <path className="t-body" d="M1 10h136q36 4 54 26 8 12 1 14H5q-4 0-4-4z" />
        <path className="t-line" d="M1 36h190q5 4 6 7L1 42z" />
        <path className="t-win" d="M138 14q22 5 36 18h-36zM112 15h18v16h-18z" />
        <path className="t-door" d="M14 16h5v14h-5zM24 16h5v14h-5zM34 16h5v14h-5zM44 16h5v14h-5zM54 16h5v14h-5zM64 16h5v14h-5z" />
        <path className="t-lamp" d="M186 38q7 1 8 5h-8z" />
        <path className="t-under" d="M20 50h58v5H20zM118 50h58v5h-58z" />
        {[30, 49, 68, 128, 147, 166].map((w) => (
          <circle key={w} className="t-under" cx={w} cy="56" r="5.5" />
        ))}
      </g>
    </svg>
  );
}

/** The land behind the journey. `speed` 1 is an easy ride, 0 is standing at `station`. */
export function Scenery({ speed, station }: { speed: number; station: string }) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef(speed);

  // The train gains and loses speed like a train: the running animations are sped up a little each frame
  useEffect(() => {
    const layers = box.current?.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation && a.animationName === 'hs-run') ?? [];
    const set = (rate: number) => {
      now.current = rate;
      layers.forEach((a) => (a.playbackRate = rate));
    };
    if (still()) return;
    const from = now.current;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const part = Math.max(0, Math.min(1, (t - began) / 1600));
      set(from + (speed - from) * (1 - (1 - part) ** 2));
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [speed]);

  return (
    <div ref={box} className={speed === 0 ? 'hs at' : 'hs'} aria-hidden="true">
      <i className="hs-sun" />
      {['clouds', 'hills', 'trees'].map((name) => (
        <i key={name} className={`hs-l hs-${name}`} />
      ))}
      <i className="hs-ground" />
      <div className="hs-stop">
        <b>{station}</b>
      </div>
      <i className="hs-l hs-ties" />
      <TrainArt />
      <i className="hs-l hs-poles" />
    </div>
  );
}
