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
import { useEffect, useRef, useState } from 'react';
import { Camera, Matrix4, Mesh, WebGLRenderer, type Group } from 'three';
import { distanceKm, type GeoPoint } from '../../../../shared/rail-map';
import type { CoachPosition } from '../../../../shared/types';
import { METRES, metresFrom, toLines, trackFrom, worldOf, type Metres } from '../../lib/track';
import { useUi } from '../../lib/ui';
import { paintFields } from './fields';
import { plantTrees, type Obstacle } from './landscape';
import { BOGIE_AT, buildScene, COACH_STEP, type CoachLook, type TrackPoint } from './train-model';

setWorkerUrl(workerUrl);

/** Free vector map: no key, no request limit, credit required (shown on the map). */
const STYLES = { light: 'https://tiles.openfreemap.org/styles/liberty', dark: 'https://tiles.openfreemap.org/styles/dark' };
const TRACK_AHEAD_M = 900;
/** After this many metres the track, fields and trees are laid out anew around the train. */
const LAY_AGAIN_M = 260;
/** A train that moves by itself is put right only when it is this far from its real or planned place. */
const DRIFT_KM = 0.7;
const FRAME_MS = 33;
const TRACK_STEP_M = 8;
const FIELD_LAYERS = [
  { id: 'fields-far', size: 7000, pixels: 2048 },
  { id: 'fields-near', size: 1300, pixels: 2048 },
];
/** From this many houses on the loaded map the ground is that of a town. */
const TOWN_HOUSES = 80;
/** Seat coaches drawn when the order of the train is not known. */
const UNKNOWN_COACHES = 7;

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

function looksOf(coaches: CoachPosition[]): CoachLook[] {
  const known = coaches.filter((c) => c.classCode !== 'ENGINE');
  if (!known.length) return Array.from({ length: UNKNOWN_COACHES }, () => ({ code: '', kind: 'chair' }));
  return known.map(({ code, classCode }) => ({
    code: ['POWER', 'DINING', 'GUARD'].includes(classCode) ? '' : code,
    kind: classCode.startsWith('AC') || classCode === 'SNIGDHA' ? 'ac' : ['POWER', 'DINING', 'GUARD'].includes(classCode) ? 'service' : 'chair',
  }));
}

/** The train on a tilted map, in its real size and moving at `speed` metres a second. `forward` is the direction of travel in radians. */
export default function Train3d({
  at,
  forward,
  speed,
  number,
  name,
  coaches,
}: {
  at: GeoPoint;
  forward: number;
  speed: number;
  number: string;
  name: string;
  coaches: CoachPosition[];
}) {
  const { T, dark } = useUi();
  const boxRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const place = useRef({ at, forward, speed });
  place.current = { at, forward, speed };
  const checkRef = useRef<(() => void) | null>(null);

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

    const long = (looks.length + 1) * COACH_STEP + 60;
    const middles = Array.from({ length: looks.length + 1 }, (_, i) => 10 + i * COACH_STEP);
    // The track around the train in metres from `origin`, and how far along it the front of the train is
    let way: Metres[] = [];
    let frontAt = 0;
    let travelled = 0;
    let lookedAt: Metres = { x: 0, y: 0 };

    const setTrain = () => {
      const front = frontAt + travelled;
      const bogies = pointsOn(
        way,
        middles.flatMap((m, i) => (i ? [front - m + BOGIE_AT, front - m - BOGIE_AT] : [front - m + 6, front - m - 6])),
      );
      model.move(middles.map((_, i) => [bogies[i * 2], bogies[i * 2 + 1]]));
      return pointsOn(way, [front - 24])[0];
    };
    const lonLat = (p: Metres): GeoPoint => ({ lat: origin.lat + p.y / METRES, lon: origin.lon + p.x / (METRES * Math.cos((origin.lat * Math.PI) / 180)) });

    /** Lays out everything around the train. The camera keeps its angle and its distance to the train unless `centre` is set. */
    const lay = (from: GeoPoint, facingNow: number, centre: boolean) => {
      const camera0 = map.getCenter();
      const lookedLonLat = lonLat(lookedAt);
      const rails = features('transportation', ['==', ['get', 'class'], 'rail']).flatMap(toLines);
      const behind = trackFrom(rails, from, facingNow + Math.PI, long + TRACK_AHEAD_M);
      const ahead = trackFrom(rails, from, facingNow, TRACK_AHEAD_M);
      origin = behind[0];
      const back = behind.map((p) => metresFrom(origin, p));
      const front = ahead.map((p) => metresFrom(origin, p));
      way = [...[...back].reverse(), ...front.slice(1)];
      frontAt = back.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - back[i - 1].x, p.y - back[i - 1].y) : 0), 0);
      travelled = 0;
      const line = pointsOn(way, steps(TRACK_STEP_M, frontAt + TRACK_AHEAD_M - 20));
      model.layTrack(line);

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

      lookedAt = setTrain();
      const look = lonLat(lookedAt);
      map.jumpTo({ center: centre ? [look.lon, look.lat] : [camera0.lng + look.lon - lookedLonLat.lon, camera0.lat + look.lat - lookedLonLat.lat] });
      map.triggerRepaint();
    };

    let held = false;
    const hold = () => (held = true);
    const release = () => (held = false);
    container.addEventListener('pointerdown', hold);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    let frame = 0;
    let before = 0;
    let pace = place.current.speed;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drive = (time: number) => {
      frame = requestAnimationFrame(drive);
      const passed = time - before;
      if (passed < FRAME_MS) return;
      before = time;
      // After a pause of the browser the train goes on from where it was
      const seconds = Math.min(passed, 250) / 1000;
      pace += (place.current.speed - pace) * Math.min(1, seconds * 0.4);
      if (still || pace < 0.05) return;
      travelled += pace * seconds;
      const look = setTrain();
      // A hand on the map or a zoom goes first; the camera catches up afterwards
      if (!held && !map.isMoving()) {
        const [a, b, camera0] = [lonLat(lookedAt), lonLat(look), map.getCenter()];
        lookedAt = look;
        map.jumpTo({ center: [camera0.lng + b.lon - a.lon, camera0.lat + b.lat - a.lat] });
      } else map.triggerRepaint();
      if (travelled > LAY_AGAIN_M && !held && !map.isMoving()) {
        const [front] = pointsOn(way, [frontAt + travelled]);
        lay(lonLat(front), front.forward, false);
      }
    };
    /** Puts the train where it should be when it has got too far from there. */
    const check = () => {
      const { at: should, forward: facingNow, speed: goes } = place.current;
      const [front] = pointsOn(way, [frontAt + travelled]);
      if (distanceKm(lonLat(front), should) > (goes > 1 && !still ? DRIFT_KM : 0.03)) lay(should, facingNow, true);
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
      // The track, roads and houses come with the map tiles, so the train is set on them once those are there
      map.once('idle', () => {
        lay(place.current.at, place.current.forward, true);
        checkRef.current = check;
        before = performance.now();
        frame = requestAnimationFrame(drive);
      });
    });
    map.on('error', () => {
      if (!map.isStyleLoaded()) setFailed(true);
    });
    return () => {
      checkRef.current = null;
      cancelAnimationFrame(frame);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      map.remove();
      renderer?.dispose();
    };
  }, [dark, number, name, coaches]);

  useEffect(() => {
    checkRef.current?.();
  }, [at.lat, at.lon, forward]);

  return (
    <div className={dark ? 'sc dk' : 'sc'}>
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
