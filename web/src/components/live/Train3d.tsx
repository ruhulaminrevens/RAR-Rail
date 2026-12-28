import { LngLatBounds, Map as MapView, NavigationControl, setWorkerUrl, type ExpressionSpecification, type GeoJSONSource, type LineLayerSpecification, type MapGeoJSONFeature } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection } from 'geojson';
import { useEffect, useRef, useState } from 'react';
import { distanceKm, type GeoPoint } from '../../../../shared/rail-map';
import { useUi } from '../../lib/ui';

setWorkerUrl(workerUrl);

/** Free vector map with building heights: no key, no request limit, credit required (shown on the map). */
const STYLES = { light: 'https://tiles.openfreemap.org/styles/liberty', dark: 'https://tiles.openfreemap.org/styles/dark' };
const SOURCE = 'rar-train';
const COACH_M = 20;
const COACH_GAP_M = 1.6;
const HALF_WIDTH_M = 1.6;
const NEAR_RAIL_KM = 1;
/** The camera looks at the front of the train, about this far behind its nose. */
const LOOK_AT_M = 60;

type Line = GeoPoint[];

const toDegrees = (at: GeoPoint, east: number, north: number): [number, number] => [
  at.lon + east / (111_320 * Math.cos((at.lat * Math.PI) / 180)),
  at.lat + north / 111_320,
];

/** Compass direction from one point to another, in radians. */
const heading = (a: GeoPoint, b: GeoPoint): number => Math.atan2((b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat);

/** Points of the track behind the engine, `step` metres apart. Past the end of a known track it goes on straight. */
function trackBehind(rails: Line[], at: GeoPoint, forward: number, metres: number[]): Array<{ at: GeoPoint; forward: number }> {
  let found: { line: Line; index: number; on: GeoPoint } | null = null;
  let nearest = NEAR_RAIL_KM;
  const scale = Math.cos((at.lat * Math.PI) / 180);
  for (const line of rails) {
    for (let index = 1; index < line.length; index++) {
      const [a, b] = [line[index - 1], line[index]];
      const [dx, dy] = [(b.lon - a.lon) * scale, b.lat - a.lat];
      const length = dx * dx + dy * dy;
      const share = length ? Math.max(0, Math.min(1, ((at.lon - a.lon) * scale * dx + (at.lat - a.lat) * dy) / length)) : 0;
      const on = { lat: a.lat + (b.lat - a.lat) * share, lon: a.lon + (b.lon - a.lon) * share };
      const km = distanceKm(on, at);
      if (km < nearest) {
        nearest = km;
        found = { line, index, on };
      }
    }
  }
  let way: Line = [at];
  let direction = forward;
  if (found) {
    const { line, index, on } = found;
    const along = heading(line[index - 1], line[index]);
    const sameWay = Math.cos(along - forward) >= 0;
    direction = sameWay ? along : along + Math.PI;
    way = [on, ...(sameWay ? line.slice(0, index).reverse() : line.slice(index))];
  }
  return metres.map((target) => {
    let left = target;
    for (let i = 1; i < way.length; i++) {
      const length = distanceKm(way[i - 1], way[i]) * 1000;
      if (length >= left && length > 0) {
        const share = left / length;
        return {
          at: { lat: way[i - 1].lat + (way[i].lat - way[i - 1].lat) * share, lon: way[i - 1].lon + (way[i].lon - way[i - 1].lon) * share },
          forward: heading(way[i], way[i - 1]),
        };
      }
      left -= length;
    }
    const last = way[way.length - 1];
    const dir = way.length > 1 ? heading(last, way[way.length - 2]) : direction;
    const [lon, lat] = toDegrees(last, -Math.sin(dir) * left, -Math.cos(dir) * left);
    return { at: { lat, lon }, forward: dir };
  });
}

/** The train as boxes in real size: an engine and its coaches with a window band. */
function buildTrain(rails: Line[], at: GeoPoint, forward: number, coaches: number): FeatureCollection {
  const length = COACH_M + COACH_GAP_M;
  const middles = Array.from({ length: coaches + 1 }, (_, i) => i * length);
  const features = trackBehind(rails, at, forward, middles).flatMap((c, i): Feature[] => {
    const [s, k] = [Math.sin(c.forward), Math.cos(c.forward)];
    const box = (halfWidth: number, base: number, top: number, color: string): Feature => ({
      type: 'Feature',
      properties: { base, top, color },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [1, 1],
            [1, -1],
            [-1, -1],
            [-1, 1],
            [1, 1],
          ].map(([l, w]) => toDegrees(c.at, s * l * (COACH_M / 2) + k * w * halfWidth, k * l * (COACH_M / 2) - s * w * halfWidth)),
        ],
      },
    });
    return i === 0
      ? [box(HALF_WIDTH_M, 0.8, 4.4, '#ffb52e')]
      : [box(HALF_WIDTH_M, 0.8, 2.3, '#f4f8fb'), box(HALF_WIDTH_M * 1.02, 2.3, 3.2, '#0369a1'), box(HALF_WIDTH_M, 3.2, 4.2, '#4b93c0')];
  });
  return { type: 'FeatureCollection', features };
}

function railLines(features: MapGeoJSONFeature[]): Line[] {
  return features.flatMap(({ geometry }) => {
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : [];
    return lines.map((line) => line.map(([lon, lat]) => ({ lat, lon })));
  });
}

/** The live train on a tilted map with buildings. `forward` is the direction of travel in radians. */
export default function Train3d({ at, forward, coaches }: { at: GeoPoint; forward: number; coaches: number }) {
  const { T, dark } = useUi();
  const boxRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const place = useRef({ at, forward, coaches });
  place.current = { at, forward, coaches };
  const drawRef = useRef<((move: boolean) => void) | null>(null);

  useEffect(() => {
    const container = boxRef.current;
    if (!container) return;
    const { at: first, forward: facing } = place.current;
    let map: MapView;
    try {
      map = new MapView({
        container,
        style: dark ? STYLES.dark : STYLES.light,
        center: [first.lon, first.lat],
        zoom: 17.2,
        pitch: 62,
        bearing: (facing * 180) / Math.PI + 32,
        maxPitch: 75,
        attributionControl: { compact: true },
        // The country and a little around it, so nobody gets lost on the way
        maxBounds: new LngLatBounds([86.5, 19.5], [94, 27.8]),
      });
    } catch {
      // No WebGL in this browser
      setFailed(true);
      return;
    }
    map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    const tileSource = () => Object.entries(map.getStyle().sources).find(([, s]) => s.type === 'vector')?.[0];
    const draw = (move: boolean) => {
      const source = map.getSource<GeoJSONSource>(SOURCE);
      if (!source) return;
      const now = place.current;
      const vector = tileSource();
      const rails = vector
        ? railLines(map.querySourceFeatures(vector, { sourceLayer: 'transportation', filter: ['==', ['get', 'class'], 'rail'] }) as MapGeoJSONFeature[])
        : [];
      source.setData(buildTrain(rails, now.at, now.forward, now.coaches));
      const [{ at: middle }] = trackBehind(rails, now.at, now.forward, [LOOK_AT_M]);
      map.easeTo({ center: [middle.lon, middle.lat], duration: move ? 1500 : 0 });
    };
    drawRef.current = draw;
    map.on('load', () => {
      map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      const tiles = tileSource();
      if (tiles) {
        // The map draws tracks as a hairline; here they are the main thing
        const width = (metres: number): ExpressionSpecification => ['interpolate', ['exponential', 2], ['zoom'], 12, 1, 20, metres * 12];
        const track: Omit<LineLayerSpecification, 'id'> = { type: 'line', source: tiles, 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'rail'] };
        map.addLayer({ ...track, id: `${SOURCE}-bed`, paint: { 'line-color': dark ? '#33424f' : '#c9bfae', 'line-width': width(4) } });
        map.addLayer({ ...track, id: `${SOURCE}-ties`, paint: { 'line-color': dark ? '#7f93a3' : '#7a6f60', 'line-width': width(2.4), 'line-dasharray': [0.12, 0.25] } });
      }
      map.addLayer({
        id: SOURCE,
        type: 'fill-extrusion',
        source: SOURCE,
        paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'top'] },
      });
      draw(false);
      // Tracks come with the map tiles, so the train is set on them once those are there
      map.once('idle', () => draw(false));
    });
    map.on('error', () => {
      if (!map.isStyleLoaded()) setFailed(true);
    });
    return () => {
      drawRef.current = null;
      map.remove();
    };
  }, [dark]);

  useEffect(() => drawRef.current?.(true), [at.lat, at.lon, forward]);

  return (
    <div className="sc">
      <div ref={boxRef} className="sc-map" role="img" aria-label={T('ট্রেনের 3D দৃশ্য', '3D view of the train')} />
      {failed && (
        <p className="sc-no">
          {T('3D ম্যাপ খোলা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন, অথবা সাধারণ ম্যাপ দেখুন।', 'The 3D map did not open. Check the internet and try again, or use the normal map.')}
        </p>
      )}
    </div>
  );
}
