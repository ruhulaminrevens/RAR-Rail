import {
  GeoJSONSource,
  ImageSource,
  LngLatBounds,
  Map as MapView,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import { useEffect, useRef } from 'react';
import { TRAIN_BY_NUMBER, TRAINS } from '../../../../shared/br-data';
import { plannedPosition, type LiveTrain } from '../../../../shared/live-train';
import { distanceKm, GEO_BY_STATION, headingAtKm, networkLines, pathBetween, pointAtKm, trainPath, type GeoPoint } from '../../../../shared/rail-map';
import { stationName, trainName } from '../../lib/format';
import { cutLine, METRES, nearestOnLines, toLines, trackFrom, worldOf, type Line } from '../../lib/track';
import { useUi } from '../../lib/ui';
import { Icon } from '../Icon';
import { paintFields } from './fields';

setWorkerUrl(workerUrl);

/** Free vector map: no key, no request limit, credit required (shown on the map). */
const STYLES = { light: 'https://tiles.openfreemap.org/styles/liberty', dark: 'https://tiles.openfreemap.org/styles/dark' };
const COUNTRY = new LngLatBounds([88.35, 21.0], [92.35, 26.45]);
/** The country and a little around it, so nobody gets lost on the way. */
const LIMITS = new LngLatBounds([84.5, 18.5], [96.5, 28.8]);
/** Riding along: near the ground and tilted, so the country visibly goes by. */
const RIDE = { zoom: 15.2, pitch: 57 };
/** The train goes a little to the side, so its whole length is seen. */
const RIDE_TURN = -38;
const FIELDS_M = 11_000;
const FIELDS_AGAIN_KM = 1.5;
const RAILS_EVERY_MS = 1200;
/** From this zoom on trains stand on the exact rails of the map. */
const RAILS_FROM = 13;
const RAILS_KM = 0.6;
const TRAIN_M = 260;
/** The way a train has come in about the last quarter of an hour, drawn behind it. */
const TRAIL_KM = 16;
const FRAME_MS = 66;
const FONT = '"Anek Bangla Variable", system-ui, sans-serif';

const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const colorsOf = (dark: boolean) =>
  dark
    ? { rail: '#6d94ad', tie: '#0d1e2d', way: '#58c4f6', trail: '#58c4f6', text: '#e8f3fa', halo: '#0a1825', dot: '#0d1e2d', soft: '#9fbacd' }
    : { rail: '#3d5a70', tie: '#ffffff', way: '#0369a1', trail: '#0a86c9', text: '#0b2233', halo: '#ffffff', dot: '#ffffff', soft: '#47637a' };

const collection = <G extends LineString | Point>(features: Array<Feature<G>>): FeatureCollection<G> => ({ type: 'FeatureCollection', features });
const lineOf = (points: GeoPoint[], properties = {}): Feature<LineString> => ({
  type: 'Feature',
  properties,
  geometry: { type: 'LineString', coordinates: points.map((p) => [p.lon, p.lat]) },
});

/** How many trains stop at a station: its rank when names compete for room. */
const stopsAt = new Map<string, number>();
for (const t of TRAINS) for (const s of t.stops) stopsAt.set(s.stationId, (stopsAt.get(s.stationId) ?? 0) + 1);

/** The map library breaks joined Bangla letters, so names are drawn by the browser and put on the map as pictures. */
function nameImage(text: string, big: boolean, color: string, halo: string) {
  const ratio = 2;
  const size = (big ? 14 : 12.5) * ratio;
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = `${big ? 700 : 600} ${size}px ${FONT}`;
  c.font = font;
  canvas.width = Math.ceil(c.measureText(text).width) + 8 * ratio;
  canvas.height = Math.ceil(size * 1.6);
  c.font = font;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = 3.5 * ratio;
  c.strokeStyle = halo;
  c.strokeText(text, 4 * ratio, canvas.height / 2);
  c.fillStyle = color;
  c.fillText(text, 4 * ratio, canvas.height / 2);
  return { image: c.getImageData(0, 0, canvas.width, canvas.height), pixelRatio: ratio };
}

/** The free map in the colours of the app, with town names as pictures too. */
function dress(style: StyleSpecification, dark: boolean, bangla: boolean): StyleSpecification {
  const layers = style.layers.filter((l) => !/^(poi|airport|highway-shield|road_shield|building-3d|label_state)/.test(l.id) && !/one_way/.test(l.id));
  for (const l of layers) {
    if (l.type === 'fill' && l.paint?.['fill-pattern']) l.paint = { 'fill-color': dark ? '#17352b' : '#cfe3bd', 'fill-opacity': 0.5 };
    if (l.type === 'background') l.paint = { 'background-color': dark ? '#10212c' : '#f0f4ea' };
    else if (l.type === 'raster') l.paint = { ...l.paint, 'raster-opacity': 0.45 };
    else if (l.type === 'fill' && l['source-layer'] === 'water') l.paint = { 'fill-color': dark ? '#0c3a55' : '#9fd3ec' };
    else if (l.type === 'line' && l['source-layer'] === 'waterway') l.paint = { ...l.paint, 'line-color': dark ? '#0f4866' : '#8ccbe8' };
    else if (l.type === 'symbol' && l['source-layer'] === 'place' && bangla) {
      const { 'text-field': _, ...layout } = l.layout ?? {};
      l.layout = {
        ...(layout.visibility ? { visibility: layout.visibility } : {}),
        'icon-image': ['concat', 'p|', ['coalesce', ['get', 'name:bn'], ['get', 'name']]],
        'icon-size': /village|other/.test(l.id) ? 0.88 : 1,
        'icon-padding': 4,
      };
      l.paint = {};
    }
  }
  return { ...style, layers };
}

export interface LiveMapProps {
  lives: LiveTrain[];
  /** The time to show trains at. */
  read: () => number;
  /** Members' positions belong to the present only. */
  present: boolean;
  picked: string;
  onPick: (train: string) => void;
  /** The map stays with the chosen train. */
  follow: boolean;
  onFollow: (on: boolean) => void;
  onStation?: (id: string) => void;
  /** Only the chosen train, on its whole way. */
  single?: boolean;
  onFail: () => void;
}

interface Placed {
  at: GeoPoint;
  km: number;
  live: LiveTrain | null;
}

/** The railway on a real map with every train that is on its way, moving. */
export default function LiveMap(props: LiveMapProps) {
  const { lang, T, dark } = useUi();
  const boxRef = useRef<HTMLDivElement>(null);
  const now = useRef(props);
  now.current = props;
  const text = useRef(T);
  text.current = T;
  const changed = useRef<(() => void) | null>(null);
  const whole = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = boxRef.current;
    if (!container) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const colors = colorsOf(dark);
    let map: MapView | null = null;
    let frame = 0;
    let gone = false;

    const start = (style: StyleSpecification) => {
      const { single, picked } = now.current;
      const wayOf = (number: string) => (TRAIN_BY_NUMBER[number] ? trainPath(TRAIN_BY_NUMBER[number]) : []);
      const bounds = single ? wayOf(picked).reduce((b, p) => b.extend([p.lon, p.lat]), new LngLatBounds()) : COUNTRY;
      const fit = { padding: single ? { top: 36, bottom: 56, left: 40, right: 70 } : { top: 8, bottom: 40, left: 8, right: 8 } };
      const view = new MapView({
        container,
        style: dress(style, dark, lang === 'bn'),
        bounds,
        fitBoundsOptions: fit,
        maxBounds: LIMITS,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        maxZoom: 17,
        maxPitch: 65,
      });
      map = view;
      view.touchZoomRotate.disableRotation();
      view.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      view.on('error', () => {
        if (!view.isStyleLoaded() && !view.loaded() && !navigator.onLine) now.current.onFail();
      });
      view.setMissingStyleImageResolver((id) => {
        const [kind, name] = [id.slice(0, 1), id.slice(2)];
        if (id[1] !== '|' || !name || view.hasImage(id)) return;
        const { image, pixelRatio } = nameImage(name, kind === 'b', kind === 'p' ? colors.soft : colors.text, colors.halo);
        view.addImage(id, image, { pixelRatio });
      });
      // Only a hand on the map ends the following, not the following itself
      view.on('dragstart', () => now.current.follow && now.current.onFollow(false));

      const markers = new Map<string, { marker: Marker; button: HTMLButtonElement; arrow: HTMLElement; look: string }>();
      const markerOf = (number: string) => {
        const known = markers.get(number);
        if (known) return known;
        const button = document.createElement('button');
        button.type = 'button';
        const arrow = document.createElement('i');
        const label = document.createElement('span');
        label.textContent = number;
        button.append(arrow, label);
        button.addEventListener('click', (e) => {
          e.stopPropagation();
          now.current.onPick(number);
        });
        const made = { marker: new Marker({ element: button, subpixelPositioning: true }).setLngLat([90, 24]).addTo(view), button, arrow, look: '' };
        markers.set(number, made);
        return made;
      };

      const places = (at: number): Map<string, Placed> => {
        const { lives, present, single: one, picked: chosen } = now.current;
        const found = new Map<string, Placed>();
        if (present)
          for (const live of lives) if (TRAIN_BY_NUMBER[live.trainNumber]) found.set(live.trainNumber, { at: { lat: live.lat, lon: live.lon }, km: live.km, live });
        for (const train of one ? [TRAIN_BY_NUMBER[chosen]] : TRAINS) {
          if (found.has(train.number)) continue;
          const position = plannedPosition(train, at);
          const point = position && pointAtKm(trainPath(train), position.km);
          if (point) found.set(train.number, { at: point, km: position.km, live: null });
        }
        return found;
      };

      // The rails near the middle of the map, read again now and then as new tiles come in
      let rails: Line[] = [];
      let railsRead = 0;
      const readRails = (time: number) => {
        if (time - railsRead < RAILS_EVERY_MS) return;
        railsRead = time;
        const source = Object.entries(style.sources).find(([, src]) => src.type === 'vector')?.[0];
        rails =
          source && view.getZoom() >= RAILS_FROM - 0.5
            ? view.querySourceFeatures(source, { sourceLayer: 'transportation', filter: ['==', ['get', 'class'], 'rail'] }).flatMap(toLines)
            : [];
      };
      // The free map knows no fields, so the open country near the train is drawn
      let fieldsAt: GeoPoint | null = null;
      const layFields = (at: GeoPoint) => {
        if (fieldsAt && distanceKm(fieldsAt, at) < FIELDS_AGAIN_KM) return;
        fieldsAt = at;
        const middle = worldOf(at);
        const [lat, lon] = [FIELDS_M / 2 / METRES, FIELDS_M / 2 / (METRES * Math.cos((at.lat * Math.PI) / 180))];
        view.getSource<ImageSource>('fields')?.updateImage({
          url: paintFields(FIELDS_M, 2048, middle.x - FIELDS_M / 2, middle.y + FIELDS_M / 2, dark, false),
          coordinates: [
            [at.lon - lon, at.lat + lat],
            [at.lon + lon, at.lat + lat],
            [at.lon + lon, at.lat - lat],
            [at.lon - lon, at.lat - lat],
          ],
        });
      };

      let ready = false;
      let wayFor = '';
      let followed = '';
      let last = 0;
      const show = (time: number) => {
        const { read, picked: chosen, follow, single: one } = now.current;
        const trains = places(read());
        for (const [number, { marker }] of markers)
          if (!trains.has(number)) {
            marker.remove();
            markers.delete(number);
          }
        const trails: Array<Feature<LineString>> = [];
        const bodies: Array<Feature<LineString>> = [];
        if (ready) readRails(time);
        const close = rails.length > 0 && view.getZoom() >= RAILS_FROM;
        const inView = close ? view.getBounds() : null;
        for (const [number, place] of trains) {
          const { km, live } = place;
          const { marker, button, arrow, look } = markerOf(number);
          const path = wayOf(number);
          const facing = headingAtKm(path, km);
          if (inView?.contains([place.at.lon, place.at.lat])) {
            const onRail = nearestOnLines(rails, place.at, RAILS_KM)?.on;
            if (onRail) {
              place.at = onRail;
              bodies.push(lineOf(cutLine(trackFrom(rails, onRail, facing + Math.PI, TRAIN_M), TRAIN_M), { live: live !== null }));
            }
          }
          marker.setLngLat([place.at.lon, place.at.lat]);
          arrow.style.transform = `rotate(${facing - (view.getBearing() * Math.PI) / 180}rad)`;
          const wanted = `maplibregl-marker tm-mk${live ? ' lv' : ''}${number === chosen ? ' on' : ''}`;
          if (look !== wanted) {
            markers.get(number)!.look = wanted;
            button.className = wanted;
            const name = `${number} ${trainName(TRAIN_BY_NUMBER[number], lang)}`;
            button.setAttribute('aria-label', live ? `${name}, live` : text.current(`${name}, সময়সূচির হিসাব`, `${name}, by the timetable`));
            button.title = name;
          }
          if (!one) trails.push(lineOf(pathBetween(path, Math.max(0, km - TRAIL_KM), km), { live: live !== null }));
        }
        if (!ready) return;
        view.getSource<GeoJSONSource>('trails')?.setData(collection(trails));
        view.getSource<GeoJSONSource>('bodies')?.setData(collection(bodies));
        const here = trains.get(chosen);
        if (wayFor !== chosen || here) {
          const way = wayOf(chosen);
          const end = way[way.length - 1]?.km ?? 0;
          view.getSource<GeoJSONSource>('way')?.setData(
            collection(
              way.length
                ? [lineOf(way), ...(here ? [lineOf(pathBetween(way, 0, Math.min(here.km, end)), { done: true })] : [])]
                : [],
            ),
          );
        }
        if (wayFor !== chosen) {
          wayFor = chosen;
          const train = TRAIN_BY_NUMBER[chosen];
          view.setFilter('stop-dots', ['in', ['get', 'id'], ['literal', train ? train.stops.map((s) => s.stationId) : []]]);
          view.setFilter('stop-names', ['in', ['get', 'id'], ['literal', train ? train.stops.map((s) => s.stationId) : []]]);
        }
        if (!follow) {
          if (followed) {
            view.scrollZoom.disable();
            view.scrollZoom.enable();
          }
          followed = '';
        } else if (here) {
          const center: [number, number] = [here.at.lon, here.at.lat];
          layFields(here.at);
          if (followed !== chosen) {
            followed = chosen;
            view.scrollZoom.disable();
            view.scrollZoom.enable({ around: 'center' });
            last = time + 60;
            view.flyTo({ center, zoom: RIDE.zoom, pitch: RIDE.pitch, bearing: (headingAtKm(wayOf(chosen), here.km) * 180) / Math.PI + RIDE_TURN, duration: still ? 0 : 1800, essential: true });
          } else if (!view.isMoving()) view.jumpTo({ center });
        }
      };
      const loop = (time: number) => {
        if (gone) return;
        frame = requestAnimationFrame(loop);
        if (time - last < (still ? 1000 : FRAME_MS)) return;
        last = time;
        show(time);
      };

      view.on('load', () => {
        if (gone) return;
        // The credit folds behind its button, so it does not cover a small map
        container.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
        view.addSource('fields', { type: 'image', url: EMPTY_IMAGE, coordinates: [[90, 24], [90.01, 24], [90.01, 23.99], [90, 23.99]] });
        const ground = view.getStyle().layers.find((l) => l.type !== 'background' && l.type !== 'raster')?.id;
        view.addLayer({ id: 'fields', type: 'raster', source: 'fields', minzoom: 12.5, paint: { 'raster-fade-duration': 0, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0, 13.8, 0.62] } }, ground);
        view.addSource('rails', { type: 'geojson', data: collection(networkLines().map((l) => lineOf(l))) });
        view.addSource('way', { type: 'geojson', data: collection<LineString>([]) });
        view.addSource('trails', { type: 'geojson', lineMetrics: true, data: collection<LineString>([]) });
        view.addSource('bodies', { type: 'geojson', data: collection<LineString>([]) });
        view.addSource('stations', {
          type: 'geojson',
          data: collection<Point>(
            [...GEO_BY_STATION].map(([id, p]) => ({
              type: 'Feature',
              properties: { id, name: stationName(id, lang), rank: -(stopsAt.get(id) ?? 0) },
              geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
            })),
          ),
        });
        const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
        const under = view.getStyle().layers.find((l) => l.type === 'symbol')?.id;
        // Near the ground the map has the exact rails, so the drawn line gives way to them
        const fade = (full: number) => ['interpolate', ['linear'], ['zoom'], 12.6, full, 13.4, 0] as ['interpolate', ['linear'], ['zoom'], number, number, number, number];
        view.addLayer({ id: 'rails', type: 'line', source: 'rails', layout: round, paint: { 'line-color': colors.rail, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.8, 10, 4], 'line-opacity': fade(0.9) } }, under);
        view.addLayer({ id: 'ties', type: 'line', source: 'rails', paint: { 'line-color': colors.tie, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 10, 2], 'line-dasharray': [4, 4], 'line-opacity': fade(1) } }, under);
        view.addLayer({ id: 'way', type: 'line', source: 'way', filter: ['!', ['has', 'done']], layout: round, paint: { 'line-color': colors.way, 'line-width': 5, 'line-opacity': fade(0.38) } }, under);
        view.addLayer({ id: 'way-done', type: 'line', source: 'way', filter: ['has', 'done'], layout: round, paint: { 'line-color': colors.way, 'line-width': 5, 'line-opacity': fade(1) } }, under);
        for (const live of [false, true]) {
          const [clear, full] = live ? ['rgba(255,181,46,0)', '#ffb52e'] : [`${colors.trail}00`, colors.trail];
          view.addLayer({
            id: live ? 'trails-live' : 'trails',
            type: 'line',
            source: 'trails',
            filter: ['==', ['get', 'live'], live],
            layout: round,
            paint: { 'line-width': 4.5, 'line-opacity': fade(1), 'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, clear, 1, full] },
          }, under);
        }
        const vector = Object.entries(style.sources).find(([, src]) => src.type === 'vector')?.[0];
        if (vector) {
          const exact = { type: 'line' as const, source: vector, 'source-layer': 'transportation', minzoom: 12.8, filter: ['==', ['get', 'class'], 'rail'] as ['==', ['get', string], string] };
          const wide = (at13: number, at17: number) => ['interpolate', ['exponential', 1.6], ['zoom'], 13, at13, 17, at17] as ['interpolate', ['exponential', number], ['zoom'], number, number, number, number];
          view.addLayer({ ...exact, id: 'bed', layout: round, paint: { 'line-color': colors.rail, 'line-width': wide(5, 14) } }, under);
          view.addLayer({ ...exact, id: 'sleepers', paint: { 'line-color': colors.tie, 'line-width': wide(2.6, 8), 'line-dasharray': [1.5, 1.5] } }, under);
          view.addLayer(
            {
              id: 'houses',
              type: 'fill-extrusion',
              source: vector,
              'source-layer': 'building',
              minzoom: 14,
              paint: { 'fill-extrusion-color': dark ? '#2f4a5e' : '#e6dcc8', 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5], 'fill-extrusion-opacity': 0.9 },
            },
            under,
          );
          view.addLayer({ id: 'train-edge', type: 'line', source: 'bodies', layout: round, paint: { 'line-color': '#ffffff', 'line-width': wide(9, 22) } }, under);
          view.addLayer({ id: 'train', type: 'line', source: 'bodies', layout: round, paint: { 'line-color': ['case', ['get', 'live'], '#ffb52e', '#15803d'], 'line-width': wide(6, 17) } }, under);
          view.addLayer({ id: 'coaches', type: 'line', source: 'bodies', paint: { 'line-color': '#ffffff', 'line-width': wide(6, 17), 'line-dasharray': [0.14, 1.9] } }, under);
        }
        view.setSky(
          dark
            ? { 'sky-color': '#0a1a2c', 'horizon-color': '#1d3a50', 'fog-color': '#16293a', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 }
            : { 'sky-color': '#6db3e8', 'horizon-color': '#e4f1f7', 'fog-color': '#e6f1f2', 'sky-horizon-blend': 0.8, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 },
        );
        view.addLayer({
          id: 'station-dots',
          type: 'circle',
          source: 'stations',
          minzoom: 6.6,
          paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6.6, 1.8, 11, 5], 'circle-color': colors.dot, 'circle-stroke-color': colors.rail, 'circle-stroke-width': 1.6 },
        });
        view.addLayer({
          id: 'stop-dots',
          type: 'circle',
          source: 'stations',
          filter: ['literal', false],
          paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 3.2, 11, 6], 'circle-color': colors.dot, 'circle-stroke-color': colors.way, 'circle-stroke-width': 2.4 },
        });
        // The stops of the chosen train come last, so their names get room first
        for (const [id, kind] of [['station-names', 's'], ['stop-names', 'b']] as const)
          view.addLayer({
            id,
            type: 'symbol',
            source: 'stations',
            ...(kind === 'b' ? { filter: ['literal', false] as ['literal', boolean] } : {}),
            layout: { 'icon-image': ['concat', `${kind}|`, ['get', 'name']], 'icon-anchor': 'left', 'icon-offset': [5, 0], 'icon-padding': 5, 'symbol-sort-key': ['get', 'rank'] },
          });
        for (const layer of ['station-dots', 'stop-dots', 'station-names', 'stop-names']) {
          view.on('click', layer, (e) => {
            const id = e.features?.[0]?.properties.id as string | undefined;
            if (id) now.current.onStation?.(id);
          });
          if (now.current.onStation) {
            view.on('mouseenter', layer, () => (view.getCanvas().style.cursor = 'pointer'));
            view.on('mouseleave', layer, () => (view.getCanvas().style.cursor = ''));
          }
        }
        ready = true;
      });
      frame = requestAnimationFrame(loop);
      whole.current = () => {
        now.current.onFollow(false);
        view.fitBounds(bounds, { ...fit, pitch: 0, bearing: 0, duration: still ? 0 : 1400 });
      };
      changed.current = () => {
        last = Math.min(last, performance.now() - 1000);
      };
    };

    Promise.all([
      fetch(dark ? STYLES.dark : STYLES.light).then((r) => {
        if (!r.ok) throw new Error(`map style ${r.status}`);
        return r.json() as Promise<StyleSpecification>;
      }),
      document.fonts.load(`600 14px ${FONT}`, 'কA'),
    ])
      .then(([style]) => {
        if (!gone) start(style);
      })
      // No internet, or no WebGL in this browser
      .catch(() => {
        if (!gone) now.current.onFail();
      });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      map?.remove();
    };
  }, [dark, lang]);

  useEffect(() => {
    changed.current?.();
  }, [props.picked, props.follow, props.present]);

  return (
    <div className={dark ? 'lmw dk' : 'lmw'}>
      <div ref={boxRef} className="lm" role="region" aria-label={T('ট্রেনের ম্যাপ', 'Map of the trains')} />
      <div className="lm-b">
        <button type="button" className={props.follow ? 'chip on' : 'chip'} aria-pressed={props.follow} onClick={() => props.onFollow(!props.follow)}>
          <Icon name="train" size={16} /> {T('ট্রেনের সাথে চলুন', 'Ride along')}
        </button>
        <button type="button" className="chip" onClick={() => whole.current?.()}>
          {props.single ? T('পুরো পথ', 'Whole way') : T('পুরো দেশ', 'Whole country')}
        </button>
      </div>
    </div>
  );
}
