import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GEO_BY_STATION, networkLines, type GeoPoint } from '../../../../shared/rail-map';
import { stationName } from '../../lib/format';
import { LAND, MAP_H, MAP_W, project, RIVERS } from '../../lib/map-base';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';

const MAX_ZOOM = 6;

export interface MapScale {
  /** 1 when the whole country fits. */
  zoom: number;
  /** Screen pixels per unit of the map grid. */
  scale: number;
}

const toPath = (points: GeoPoint[]): string =>
  points
    .map(project)
    .map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join('');

/** Puts an element on the map. Its own size does not grow with the zoom. */
export function placeAt(point: GeoPoint): { left: string; top: string } {
  const { x, y } = project(point);
  return { left: `${((x / MAP_W) * 100).toFixed(3)}%`, top: `${((y / MAP_H) * 100).toFixed(3)}%` };
}

export function StationLabel({ id, className = '' }: { id: string; className?: string }) {
  const { lang } = useUi();
  const at = GEO_BY_STATION.get(id);
  if (!at) return null;
  return (
    <span className={`ct ${className}`} style={placeAt(at)}>
      {stationName(id, lang)}
    </span>
  );
}

/** The railway of the country. `fit` is what should fill the frame at first; otherwise the whole country does. */
export function RailMap({ height: phoneHeight, route, fit, focus, children }: { height: number; route?: GeoPoint[]; fit?: GeoPoint[]; focus?: GeoPoint | null; children: (view: MapScale) => ReactNode }) {
  const { T } = useUi();
  const network = useMemo(
    () =>
      networkLines()
        .map(toPath)
        .join(''),
    [],
  );
  const frameRef = useRef<HTMLDivElement>(null);

  const fitted = useMemo(() => {
    if (!fit?.length) return null;
    const points = fit.map(project);
    const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { x: (left + right) / 2, y: (top + bottom) / 2, w: right - left + 160, h: bottom - top + 120 };
  }, [fit]);
  const [zoom, setZoom] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  // On a wide screen the map fills its column, see .grow in index.css
  const [height, setHeight] = useState(phoneHeight);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
      setHeight(entry.contentRect.height);
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // 1 = the whole country just fits the frame
  const base = width ? Math.min(width, (height * MAP_W) / MAP_H) : 0;
  const wanted = fitted && base ? Math.min(((width / fitted.w) * MAP_W) / base, ((height / fitted.h) * MAP_H) / ((base * MAP_H) / MAP_W)) : 1;
  const current = zoom ?? Math.max(1, Math.min(MAX_ZOOM, wanted));
  const mapWidth = base * current;

  // Zooming keeps the middle of the frame where it is; the first look centres on what matters
  const middle = useRef<{ x: number; y: number } | null>(null);
  const start = fitted ?? (focus ? project(focus) : null);
  const startX = start?.x ?? MAP_W / 2;
  const startY = start?.y ?? MAP_H / 2;
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !mapWidth) return;
    const at = middle.current ?? { x: startX, y: startY };
    frame.scrollLeft = (at.x / MAP_W) * mapWidth - frame.clientWidth / 2;
    frame.scrollTop = (at.y / MAP_W) * mapWidth - frame.clientHeight / 2;
  }, [mapWidth, startX, startY]);

  function changeZoom(next: number) {
    const frame = frameRef.current;
    if (frame && mapWidth) {
      middle.current =
        current === 1 && focus
          ? project(focus)
          : {
              x: ((frame.scrollLeft + frame.clientWidth / 2) / mapWidth) * MAP_W,
              y: ((frame.scrollTop + frame.clientHeight / 2) / mapWidth) * MAP_W,
            };
    }
    setZoom(Math.max(1, Math.min(MAX_ZOOM, next)));
  }

  return (
    <div className="map">
      <div className="ms" style={{ height: phoneHeight }} ref={frameRef}>
        <div className="mi" style={{ width: mapWidth, height: (mapWidth * MAP_H) / MAP_W }}>
          <svg className="base" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
            <path className="m-land" d={LAND} />
            <path className="m-river" d={RIVERS} />
            <path className="m-rail" d={network} />
            {route && <path className="m-route" d={toPath(route)} />}
          </svg>
          {mapWidth > 0 && children({ zoom: current, scale: mapWidth / MAP_W })}
        </div>
      </div>
      <div className="zm">
        <button type="button" className="ib" disabled={current >= MAX_ZOOM} onClick={() => changeZoom(current * 1.6)} aria-label={T('বড় করুন', 'Zoom in')}>
          <Icon name="plus" />
        </button>
        <button type="button" className="ib" disabled={current <= 1} onClick={() => changeZoom(current / 1.6)} aria-label={T('ছোট করুন', 'Zoom out')}>
          <Icon name="minus" />
        </button>
      </div>
      <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
        © OpenStreetMap, Natural Earth
      </a>
    </div>
  );
}
