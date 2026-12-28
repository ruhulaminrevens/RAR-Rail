import { TRAINS } from './br-data';
import { STATION_GEO } from './station-geo';
import type { TrainDefinition } from './types';

export interface GeoPoint {
  lat: number;
  lon: number;
}

/** A point of a train's way, with the timetable distance from its first station. */
export interface PathPoint extends GeoPoint {
  km: number;
  stationId: string;
}

export const GEO_BY_STATION: ReadonlyMap<string, GeoPoint> = new Map(
  STATION_GEO.trim()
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

/** An express link is dropped when stations of slower trains lie along it, up to this much longer. */
const DETOUR = 1.12;

/**
 * The railway as links between neighbouring stations, taken from the stops of every train. A straight link of an
 * express is replaced by the stations it passes, so lines bend where the railway does.
 */
function buildNetwork(): Graph {
  const links = new Map<string, [string, string, number]>();
  for (const train of TRAINS) {
    const ids = train.stops.map((s) => s.stationId).filter((id) => GEO_BY_STATION.has(id));
    for (let i = 1; i < ids.length; i++) {
      const [a, b] = [ids[i - 1], ids[i]].sort();
      links.set(`${a} ${b}`, [a, b, distanceKm(GEO_BY_STATION.get(a)!, GEO_BY_STATION.get(b)!)]);
    }
  }
  const graph: Graph = new Map();
  const connect = (a: string, b: string, km: number) => {
    if (!graph.has(a)) graph.set(a, new Map());
    graph.get(a)!.set(b, km);
  };
  // Shortest first: a long link is only needed when the shorter ones do not already join its ends
  for (const [a, b, km] of [...links.values()].sort((x, y) => x[2] - y[2])) {
    const way = shortestPath(graph, a, b);
    if (way && way.km <= km * DETOUR) continue;
    connect(a, b, km);
    connect(b, a, km);
  }
  return graph;
}

let network: Graph | undefined;
const getNetwork = (): Graph => (network ??= buildNetwork());

/** Every link once, for drawing the railway. */
export function networkLinks(): Array<[GeoPoint, GeoPoint]> {
  const out: Array<[GeoPoint, GeoPoint]> = [];
  for (const [a, nexts] of getNetwork())
    for (const b of nexts.keys()) if (a < b) out.push([GEO_BY_STATION.get(a)!, GEO_BY_STATION.get(b)!]);
  return out;
}

const paths = new Map<string, PathPoint[]>();

/** The way of a train through its stops and the stations between them. Empty when too few positions are known. */
export function trainPath(train: TrainDefinition): PathPoint[] {
  const saved = paths.get(train.number);
  if (saved) return saved;
  const known = train.stops.filter((s) => GEO_BY_STATION.has(s.stationId));
  const path: PathPoint[] = [];
  for (let i = 1; i < known.length; i++) {
    const [from, to] = [known[i - 1], known[i]];
    const ids = shortestPath(getNetwork(), from.stationId, to.stationId)?.ids ?? [from.stationId, to.stationId];
    const steps = ids.map((id, k) => (k ? distanceKm(GEO_BY_STATION.get(ids[k - 1])!, GEO_BY_STATION.get(id)!) : 0));
    const total = steps.reduce((sum, km) => sum + km, 0) || 1;
    let done = 0;
    ids.forEach((id, k) => {
      done += steps[k];
      if (i > 1 && k === 0) return;
      path.push({ ...GEO_BY_STATION.get(id)!, stationId: id, km: from.distanceKm + ((to.distanceKm - from.distanceKm) * done) / total });
    });
  }
  paths.set(train.number, path);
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
