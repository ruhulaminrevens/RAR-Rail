import {
  LngLatBounds,
  Map as MapView,
  MercatorCoordinate,
  NavigationControl,
  setWorkerUrl,
  type CustomLayerInterface,
  type FilterSpecification,
  type ImageSource,
  type MapGeoJSONFeature,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Position } from 'geojson';
import { useEffect, useRef, useState } from 'react';
import { Camera, Matrix4, Mesh, Vector3, WebGLRenderer, type Group } from 'three';
import { distanceKm, type GeoPoint } from '../../../../shared/rail-map';
import type { CoachPosition } from '../../../../shared/types';
import { useUi } from '../../lib/ui';
import { paintFields, plantTrees, type Metres, type Obstacle } from './landscape';
import { BOGIE_AT, buildScene, COACH_STEP, type CoachLook, type TrackPoint } from './train-model';

setWorkerUrl(workerUrl);

/** Free vector map: no key, no request limit, credit required (shown on the map). */
const STYLES = { light: 'https://tiles.openfreemap.org/styles/liberty', dark: 'https://tiles.openfreemap.org/styles/dark' };
const NEAR_RAIL_KM = 1;
/** Lines of two map tiles count as one track when they are this close. */
const JOIN_KM = 0.008;
const TRACK_AHEAD_M = 500;
const TRACK_STEP_M = 8;
const FIELD_LAYERS = [
  { id: 'fields-far', size: 7000, pixels: 2048 },
  { id: 'fields-near', size: 800, pixels: 2048 },
];
/** From this many houses on the loaded map the ground is that of a town. */
const TOWN_HOUSES = 80;
/** Seat coaches drawn when the order of the train is not known. */
const UNKNOWN_COACHES = 7;

type Line = GeoPoint[];

/** Compass direction from one point to another, in radians. */
const heading = (a: GeoPoint, b: GeoPoint): number => Math.atan2((b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat);

const METRES = 111_320;
const metresFrom = (origin: GeoPoint, p: GeoPoint): Metres => ({
  x: (p.lon - origin.lon) * METRES * Math.cos((origin.lat * Math.PI) / 180),
  y: (p.lat - origin.lat) * METRES,
});

function nearestOnLines(lines: Line[], at: GeoPoint, withinKm: number, not?: Line): { line: Line; index: number; on: GeoPoint } | null {
  let found: { line: Line; index: number; on: GeoPoint } | null = null;
  let nearest = withinKm;
  const scale = Math.cos((at.lat * Math.PI) / 180);
  for (const line of lines) {
    if (line === not) continue;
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
  return found;
}

/** The track from a point in the direction `towards`, at least `metres` long. Past the end of the known track it goes on straight. */
function trackFrom(rails: Line[], at: GeoPoint, towards: number, metres: number): Line {
  const way: Line = [];
  let left = metres;
  let direction = towards;
  let from = at;
  let last: Line | undefined;
  for (let part = 0; part < 6 && left > 0; part++) {
    const found = nearestOnLines(rails, from, part ? JOIN_KM : NEAR_RAIL_KM, last);
    if (!found) break;
    const { line, index, on } = found;
    const sameWay = Math.cos(heading(line[index - 1], line[index]) - direction) >= 0;
    const next = [on, ...(sameWay ? line.slice(index) : line.slice(0, index).reverse())];
    for (let i = 1; i < next.length; i++) left -= distanceKm(next[i - 1], next[i]) * 1000;
    way.push(...(part ? next.slice(1) : next));
    last = line;
    if (way.length > 1) direction = heading(way[way.length - 2], way[way.length - 1]);
    from = way[way.length - 1];
  }
  if (!way.length) way.push(at);
  if (left > 0) {
    const end = way[way.length - 1];
    way.push({
      lat: end.lat + (Math.cos(direction) * (left + 1)) / METRES,
      lon: end.lon + (Math.sin(direction) * (left + 1)) / (METRES * Math.cos((end.lat * Math.PI) / 180)),
    });
  }
  return way;
}

/** Points on a line, `at` metres from its start. The direction is that of the line. */
function pointsOn(line: Metres[], at: number[]): TrackPoint[] {
  return at.map((target) => {
    let left = target;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length >= left || i === line.length - 1) {
        const share = length ? left / length : 0;
        return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, forward: Math.atan2(b.x - a.x, b.y - a.y) };
      }
      left -= length;
    }
    return { ...line[0], forward: 0 };
  });
}

const steps = (from: number, to: number): number[] => Array.from({ length: Math.floor((to - from) / TRACK_STEP_M) + 1 }, (_, i) => from + i * TRACK_STEP_M);

const toLines = ({ geometry }: MapGeoJSONFeature): Line[] => {
  let lines: Position[][] = [];
  if (geometry.type === 'LineString') lines = [geometry.coordinates];
  else if (geometry.type === 'MultiLineString' || geometry.type === 'Polygon') lines = geometry.coordinates;
  else if (geometry.type === 'MultiPolygon') lines = geometry.coordinates.flat();
  return lines.map((line) => line.map(([lon, lat]) => ({ lat, lon })));
};

function looksOf(coaches: CoachPosition[]): CoachLook[] {
  const known = coaches.filter((c) => c.classCode !== 'ENGINE');
  if (!known.length) return Array.from({ length: UNKNOWN_COACHES }, () => ({ code: '', kind: 'chair' }));
  return known.map(({ code, classCode }) => ({
    code: ['POWER', 'DINING', 'GUARD'].includes(classCode) ? '' : code,
    kind: classCode.startsWith('AC') || classCode === 'SNIGDHA' ? 'ac' : ['POWER', 'DINING', 'GUARD'].includes(classCode) ? 'service' : 'chair',
  }));
}

/** World metres that stay the same while the train moves, so fields and trees keep their places. */
function worldOf(p: GeoPoint): Metres {
  return { x: p.lon * METRES * Math.cos((Math.round(p.lat) * Math.PI) / 180), y: p.lat * METRES };
}

/** The live train on a tilted map, in its real size. `forward` is the direction of travel in radians. */
export default function Train3d({ at, forward, number, name, coaches }: { at: GeoPoint; forward: number; number: string; name: string; coaches: CoachPosition[] }) {
  const { T, dark } = useUi();
  const boxRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const place = useRef({ at, forward });
  place.current = { at, forward };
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
        zoom: container.clientWidth < 600 ? 19.1 : 19.9,
        pitch: 72,
        // From the front and a little to the side, so the engine comes towards the viewer
        bearing: (facing * 180) / Math.PI + 180 + 38,
        maxPitch: 82,
        canvasContextAttributes: { antialias: true },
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

    const looks = looksOf(coaches);
    const model = buildScene(number, name, looks, dark);
    const camera = new Camera();
    let origin = first;
    let trees: Group | null = null;
    let renderer: WebGLRenderer | null = null;
    const layer: CustomLayerInterface = {
      id: 'rar-train',
      type: 'custom',
      renderingMode: '3d',
      onAdd: (_, gl) => {
        renderer = new WebGLRenderer({ canvas: map.getCanvas(), context: gl as WebGL2RenderingContext, antialias: true });
        renderer.autoClear = false;
      },
      render: (_, { defaultProjectionData }) => {
        const middle = MercatorCoordinate.fromLngLat([origin.lon, origin.lat]);
        const metre = middle.meterInMercatorCoordinateUnits();
        camera.projectionMatrix
          .fromArray(Array.from(defaultProjectionData.mainMatrix))
          .multiply(new Matrix4().makeTranslation(middle.x, middle.y, 0))
          .multiply(new Matrix4().makeScale(metre, -metre, metre));
        renderer?.resetState();
        renderer?.render(model.scene, camera);
      },
    };

    const tiles = () => Object.entries(map.getStyle().sources).find(([, s]) => s.type === 'vector')?.[0];
    const features = (sourceLayer: string, filter?: FilterSpecification) => {
      const source = tiles();
      return source ? (map.querySourceFeatures(source, { sourceLayer, filter }) as MapGeoJSONFeature[]) : [];
    };
    const cornersOf = (middle: GeoPoint, size: number) => {
      const [lat, lon] = [size / 2 / METRES, size / 2 / (METRES * Math.cos((middle.lat * Math.PI) / 180))];
      return [
        [middle.lon - lon, middle.lat + lat],
        [middle.lon + lon, middle.lat + lat],
        [middle.lon + lon, middle.lat - lat],
        [middle.lon - lon, middle.lat - lat],
      ] as [[number, number], [number, number], [number, number], [number, number]];
    };

    const draw = (move: boolean) => {
      const now = place.current;
      const rails = features('transportation', ['==', ['get', 'class'], 'rail']).flatMap(toLines);
      const long = (looks.length + 1) * COACH_STEP + 60;
      const behind = trackFrom(rails, now.at, now.forward + Math.PI, long + TRACK_AHEAD_M);
      const ahead = trackFrom(rails, now.at, now.forward, TRACK_AHEAD_M);
      origin = behind[0];
      const back = behind.map((p) => metresFrom(origin, p));
      const front = ahead.map((p) => metresFrom(origin, p));
      const middles = Array.from({ length: looks.length + 1 }, (_, i) => 10 + i * COACH_STEP);
      const line = [
        ...pointsOn(back, steps(TRACK_STEP_M, long + TRACK_AHEAD_M - 20))
          .reverse()
          .map((p) => ({ ...p, forward: p.forward + Math.PI })),
        ...pointsOn(front, steps(0, TRACK_AHEAD_M - 20)),
      ];
      const bogies = pointsOn(
        back,
        middles.flatMap((m, i) => (i ? [m - BOGIE_AT, m + BOGIE_AT] : [m - 6, m + 6])),
      );
      model.place(
        middles.map((_, i) => [bogies[i * 2], bogies[i * 2 + 1]]),
        line,
      );

      const houses = features('building');
      const town = houses.length > TOWN_HOUSES;
      const world = worldOf(origin);
      for (const { id, size, pixels } of FIELD_LAYERS) {
        const url = paintFields(size, pixels, world.x - size / 2, world.y + size / 2, dark, town);
        map.getSource<ImageSource>(id)?.updateImage({ url, coordinates: cornersOf(origin, size) });
      }
      const obstacles: Obstacle[] = [
        { line, clear: 11 },
        // Nothing stands between the viewer and the front of the train
        { line: [...pointsOn(back, [140, 100, 60, 20]), ...pointsOn(front, [0, 40, 80])], clear: 50 },
        ...features('transportation').flatMap((f) =>
          toLines(f).map((l) => ({ line: l.map((p) => metresFrom(origin, p)), clear: f.properties.class === 'rail' ? 10 : 7 })),
        ),
        ...features('waterway').flatMap((f) => toLines(f).map((l) => ({ line: l.map((p) => metresFrom(origin, p)), clear: 6 }))),
        ...houses.flatMap((f) => toLines(f).map((l) => ({ line: l.map((p) => metresFrom(origin, p)), clear: 4 }))),
      ];
      const areas = [...features('water'), ...houses].flatMap((f) => toLines(f).map((l) => l.map((p) => metresFrom(origin, p))));
      if (trees) {
        model.scene.remove(trees);
        trees.traverse((o) => o instanceof Mesh && o.geometry.dispose());
      }
      trees = plantTrees(world, obstacles, areas, dark);
      model.scene.add(trees);

      const [look] = pointsOn(back, [24]);
      const middle = new Vector3(look.x, look.y, 0);
      map.easeTo({
        center: [origin.lon + middle.x / (METRES * Math.cos((origin.lat * Math.PI) / 180)), origin.lat + middle.y / METRES],
        duration: move ? 1500 : 0,
      });
      map.triggerRepaint();
    };

    map.on('load', () => {
      const style = map.getStyle().layers;
      const above = style.find((l) => l.type !== 'background' && l.type !== 'raster')?.id;
      const world = worldOf(first);
      for (const { id, size, pixels } of FIELD_LAYERS) {
        map.addSource(id, { type: 'image', url: paintFields(size, pixels, world.x - size / 2, world.y + size / 2, dark, false), coordinates: cornersOf(first, size) });
        map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-fade-duration': 0 } }, above);
      }
      for (const l of style) {
        if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', dark ? '#1f3224' : '#93bb5c');
        else if (l.type === 'fill' && l['source-layer'] === 'water') map.setPaintProperty(l.id, 'fill-color', dark ? '#123a52' : '#6fb4d2');
        // Pale areas of the flat map would cover the fields; the track is drawn by the model
        else if (l.type === 'fill' && ['landuse', 'landcover', 'park'].includes(l['source-layer'] ?? '')) map.setPaintProperty(l.id, 'fill-opacity', 0.25);
        else if (/rail|building/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
      }
      map.setSky(
        dark
          ? { 'sky-color': '#0a1a2c', 'horizon-color': '#1d3a50', 'fog-color': '#16293a', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 }
          : { 'sky-color': '#6db3e8', 'horizon-color': '#e4f1f7', 'fog-color': '#dcebe9', 'sky-horizon-blend': 0.8, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 },
      );
      const source = tiles();
      if (source)
        map.addLayer({
          id: 'houses',
          type: 'fill-extrusion',
          source,
          'source-layer': 'building',
          paint: {
            'fill-extrusion-color': dark
              ? '#4c5660'
              : ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 4, '#e6d2b0', 9, '#dcb995', 18, '#d5d3c8', 45, '#b3c6d2'],
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          },
        });
      map.addLayer(layer);
      drawRef.current = draw;
      // The track, roads and houses come with the map tiles, so the train is set on them once those are there
      map.once('idle', () => draw(false));
    });
    map.on('error', () => {
      if (!map.isStyleLoaded()) setFailed(true);
    });
    return () => {
      drawRef.current = null;
      map.remove();
      renderer?.dispose();
    };
  }, [dark, number, name, coaches]);

  useEffect(() => drawRef.current?.(true), [at.lat, at.lon, forward]);

  return (
    <div className="sc">
      <div ref={boxRef} className="sc-map" role="img" aria-label={T('ট্রেনের 3D দৃশ্য', '3D view of the train')} />
      {failed && (
        <p className="sc-no">
          {T(
            '3D ম্যাপ খোলা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন, অথবা সাধারণ ম্যাপ দেখুন।',
            'The 3D map did not open. Check the internet and try again, or use the normal map.',
          )}
        </p>
      )}
    </div>
  );
}
