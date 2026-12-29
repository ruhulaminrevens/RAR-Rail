import type { Geometry, Position } from 'geojson';
import { distanceKm, headingOf as heading, type GeoPoint } from '../../../shared/rail-map';

/** The exact rails of the map tiles, for views near the ground. */

export type Line = GeoPoint[];

/** A point in metres east and north of some origin. */
export interface Metres {
  x: number;
  y: number;
}

const NEAR_RAIL_KM = 1;
/** Lines of two map tiles count as one track when they are this close. */
const JOIN_KM = 0.008;

export const METRES = 111_320;
export const metresFrom = (origin: GeoPoint, p: GeoPoint): Metres => ({
  x: (p.lon - origin.lon) * METRES * Math.cos((origin.lat * Math.PI) / 180),
  y: (p.lat - origin.lat) * METRES,
});

export function nearestOnLines(lines: Line[], at: GeoPoint, withinKm: number, not?: Line): { line: Line; index: number; on: GeoPoint } | null {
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
export function trackFrom(rails: Line[], at: GeoPoint, towards: number, metres: number): Line {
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

export const toLines = ({ geometry }: { geometry: Geometry }): Line[] => {
  let lines: Position[][] = [];
  if (geometry.type === 'LineString') lines = [geometry.coordinates];
  else if (geometry.type === 'MultiLineString' || geometry.type === 'Polygon') lines = geometry.coordinates;
  else if (geometry.type === 'MultiPolygon') lines = geometry.coordinates.flat();
  return lines.map((line) => line.map(([lon, lat]) => ({ lat, lon })));
};

/** World metres that stay the same while the train moves, so fields and trees keep their places. */
export function worldOf(p: GeoPoint): Metres {
  return { x: p.lon * METRES * Math.cos((Math.round(p.lat) * Math.PI) / 180), y: p.lat * METRES };
}

/** The first `metres` of a line. */
export function cutLine(line: Line, metres: number): Line {
  let left = metres / 1000;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const km = distanceKm(a, b);
    if (km >= left) return [...line.slice(0, i), { lat: a.lat + ((b.lat - a.lat) * left) / km, lon: a.lon + ((b.lon - a.lon) * left) / km }];
    left -= km;
  }
  return line;
}
