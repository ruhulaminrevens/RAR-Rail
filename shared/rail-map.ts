import { RAIL_LINES } from './rail-lines';
import { ESTIMATED_STATION_GEO, STATION_GEO } from './station-geo';
import type { TrainDefinition } from './types';

export interface GeoPoint {
  lat: number;
  lon: number;
}

/** A point of a train's way, with the timetable distance from its first station. */
export interface PathPoint extends GeoPoint {
  km: number;
  /** Empty for a bend of the railway between two stations. */
  stationId: string;
}

export const GEO_BY_STATION: ReadonlyMap<string, GeoPoint> = new Map(
  `${STATION_GEO.trim()}\n${ESTIMATED_STATION_GEO.trim()}`
    .split('\n')
    .map((line) => {
      const [id, lat, lon] = line.split(' ');
      return [id, { lat: Number(lat), lon: Number(lon) }] as const;
    }),
);

const KM_PER_DEGREE = 111.32;

export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const x = (b.lon - a.lon) * Math.cos(((a.lat + b.lat) * Math.PI) / 360);
  return Math.hypot(x, b.lat - a.lat) * KM_PER_DEGREE;
}

type Graph = Map<string, Map<string, number>>;

function shortestPath(graph: Graph, from: string, to: string): { ids: string[]; km: number } | null {
  const best = new Map([[from, 0]]);
  const before = new Map<string, string>();
  const open = new Set([from]);
  while (open.size) {
    let here = '';
    for (const id of open) if (!here || best.get(id)! < best.get(here)!) here = id;
    if (here === to) {
      const ids = [to];
      while (ids[0] !== from) ids.unshift(before.get(ids[0])!);
      return { ids, km: best.get(to)! };
    }
    open.delete(here);
    for (const [next, km] of graph.get(here) ?? []) {
      const total = best.get(here)! + km;
      if (total < (best.get(next) ?? Infinity)) {
        best.set(next, total);
        before.set(next, here);
        open.add(next);
      }
    }
  }
  return null;
}

/** The bends of the railway from one station to the next one, without the stations themselves. */
const BENDS = new Map<string, GeoPoint[]>();

function buildNetwork(): Graph {
  const graph: Graph = new Map();
  for (const line of RAIL_LINES.trim().split('\n')) {
    const [a, b, ...numbers] = line.split(' ');
    const bends: GeoPoint[] = [];
    for (let i = 0; i < numbers.length; i += 2) bends.push({ lat: Number(numbers[i]), lon: Number(numbers[i + 1]) });
    BENDS.set(`${a} ${b}`, bends).set(`${b} ${a}`, [...bends].reverse());
    const points = [GEO_BY_STATION.get(a)!, ...bends, GEO_BY_STATION.get(b)!];
    const km = points.reduce((sum, p, i) => (i ? sum + distanceKm(points[i - 1], p) : 0), 0);
    for (const [from, to] of [[a, b], [b, a]]) {
      if (!graph.has(from)) graph.set(from, new Map());
      graph.get(from)!.set(to, km);
    }
  }
  return graph;
}

let network: Graph | undefined;
const getNetwork = (): Graph => (network ??= buildNetwork());

/** The railway from one station to a neighbouring one, both included. */
const linkLine = (a: string, b: string): GeoPoint[] => [GEO_BY_STATION.get(a)!, ...(BENDS.get(`${a} ${b}`) ?? []), GEO_BY_STATION.get(b)!];

/** Every link once, for drawing the railway. */
export function networkLines(): GeoPoint[][] {
  const out: GeoPoint[][] = [];
  for (const [a, nexts] of getNetwork()) for (const b of nexts.keys()) if (a < b) out.push(linkLine(a, b));
  return out;
}

const paths = new WeakMap<TrainDefinition, PathPoint[]>();

/** The way of a train through its stops, the stations between them and the bends of the railway. Empty when too few positions are known. */
export function trainPath(train: TrainDefinition): PathPoint[] {
  const saved = paths.get(train);
  if (saved) return saved;
  const known = train.stops.filter((s) => GEO_BY_STATION.has(s.stationId));
  const path: PathPoint[] = [];
  for (let i = 1; i < known.length; i++) {
    const [from, to] = [known[i - 1], known[i]];
    const ids = shortestPath(getNetwork(), from.stationId, to.stationId)?.ids ?? [from.stationId, to.stationId];
    const way: Array<GeoPoint & { stationId: string }> = [{ ...GEO_BY_STATION.get(ids[0])!, stationId: ids[0] }];
    for (let k = 1; k < ids.length; k++) {
      const line = linkLine(ids[k - 1], ids[k]).slice(1);
      line.forEach((p, j) => way.push({ lat: p.lat, lon: p.lon, stationId: j === line.length - 1 ? ids[k] : '' }));
    }
    const steps = way.map((p, k) => (k ? distanceKm(way[k - 1], p) : 0));
    const total = steps.reduce((sum, km) => sum + km, 0) || 1;
    let done = 0;
    way.forEach((p, k) => {
      done += steps[k];
      if (i > 1 && k === 0) return;
      path.push({ ...p, km: from.distanceKm + ((to.distanceKm - from.distanceKm) * done) / total });
    });
  }
  paths.set(train, path);
  return path;
}

export function pointAtKm(path: PathPoint[], km: number): GeoPoint | null {
  if (!path.length) return null;
  const next = path.findIndex((p) => p.km >= km);
  if (next === 0) return path[0];
  if (next < 0) return path[path.length - 1];
  const [a, b] = [path[next - 1], path[next]];
  const share = b.km > a.km ? (km - a.km) / (b.km - a.km) : 0;
  return { lat: a.lat + (b.lat - a.lat) * share, lon: a.lon + (b.lon - a.lon) * share };
}

/** The part of the way between two distances, both ends included. */
export function pathBetween(path: PathPoint[], fromKm: number, toKm: number): GeoPoint[] {
  const [from, to] = [pointAtKm(path, fromKm), pointAtKm(path, toKm)];
  if (!from || !to) return [];
  return [from, ...path.filter((p) => p.km > fromKm && p.km < toKm), to];
}

/** Compass direction from one point to another, in radians. */
export const headingOf = (a: GeoPoint, b: GeoPoint): number => Math.atan2((b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat);

/** The direction a train travels in at `km`, in radians. */
export function headingAtKm(path: PathPoint[], km: number): number {
  const last = path[path.length - 1]?.km ?? 0;
  const from = Math.min(km, last - 0.4);
  const [a, b] = [pointAtKm(path, from), pointAtKm(path, from + 0.4)];
  return a && b ? headingOf(a, b) : 0;
}

/** Where along the way a position is. Of parts that are about equally near, the one closest to `expectedKm` counts. */
export function matchToPath(path: PathPoint[], at: GeoPoint, expectedKm: number): { km: number; offKm: number } | null {
  const scale = Math.cos((at.lat * Math.PI) / 180);
  const matches: Array<{ km: number; offKm: number }> = [];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const [dx, dy] = [(b.lon - a.lon) * scale, b.lat - a.lat];
    const [px, py] = [(at.lon - a.lon) * scale, at.lat - a.lat];
    const length = dx * dx + dy * dy;
    const share = length ? Math.max(0, Math.min(1, (px * dx + py * dy) / length)) : 0;
    matches.push({ km: a.km + (b.km - a.km) * share, offKm: Math.hypot(px - dx * share, py - dy * share) * KM_PER_DEGREE });
  }
  if (!matches.length) return null;
  const nearest = Math.min(...matches.map((m) => m.offKm));
  return matches
    .filter((m) => m.offKm <= nearest + 0.5)
    .reduce((best, m) => (Math.abs(m.km - expectedKm) < Math.abs(best.km - expectedKm) ? m : best));
}
