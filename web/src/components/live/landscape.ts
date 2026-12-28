import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import { chance } from './fields';
import type { Metres } from '../../lib/track';

/** Drawn countryside around the train. OpenStreetMap has the roads, water and houses, but no fields or trees. */

/** Something trees keep away from, with the free space on each side in metres. */
export interface Obstacle {
  line: Metres[];
  clear: number;
}

function nearLine(p: Metres, line: Metres[], clear: number): boolean {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const length = dx * dx + dy * dy;
    const share = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
    if (Math.hypot(p.x - a.x - dx * share, p.y - a.y - dy * share) < clear) return true;
  }
  return false;
}

function inside(p: Metres, ring: Metres[]): boolean {
  let is = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) is = !is;
  }
  return is;
}

const TREE_CELL = 11;
const TREES_WITHIN = 420;
const UPRIGHT = Math.PI / 2;

/** Trees in groves and along field edges, away from the track, roads, water and houses. `origin` is the front of the train in world metres. */
export function plantTrees(origin: Metres, obstacles: Obstacle[], areas: Metres[][], dark: boolean): Group {
  const near = obstacles.filter(({ line }) => line.some((p) => Math.hypot(p.x, p.y) < TREES_WITHIN * 2.5));
  const round: Matrix4[] = [];
  const palms: Matrix4[] = [];
  const [turn, up] = [new Quaternion(), new Vector3(0, 0, 1)];
  const [fromI, fromJ] = [Math.floor((origin.x - TREES_WITHIN) / TREE_CELL), Math.floor((origin.y - TREES_WITHIN) / TREE_CELL)];
  const steps = Math.ceil((TREES_WITHIN * 2) / TREE_CELL);
  for (let i = fromI; i < fromI + steps; i++) {
    for (let j = fromJ; j < fromJ + steps; j++) {
      const grove = chance(Math.floor(i / 6), Math.floor(j / 5), 5);
      if (chance(i, j, 6) > (grove > 0.8 ? 0.62 : 0.045)) continue;
      const p = { x: (i + chance(i, j, 7)) * TREE_CELL - origin.x, y: (j + chance(i, j, 8)) * TREE_CELL - origin.y };
      if (near.some((o) => nearLine(p, o.line, o.clear)) || areas.some((a) => inside(p, a))) continue;
      const size = 0.7 + chance(i, j, 9) * 0.75;
      const place = new Matrix4().compose(
        new Vector3(p.x, p.y, 0),
        turn.clone().setFromAxisAngle(up, chance(i, j, 10) * 6.3),
        new Vector3(size, size, size * (0.9 + chance(i, j, 11) * 0.3)),
      );
      (chance(i, j, 12) > 0.8 ? palms : round).push(place);
    }
  }
  const group = new Group();
  const add = (geometry: BufferGeometry, color: string, places: Matrix4[], vary = false) => {
    if (!places.length) return;
    const mesh = new InstancedMesh(geometry, new MeshLambertMaterial({ color: vary ? '#ffffff' : color, flatShading: vary }), places.length);
    places.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      if (vary) mesh.setColorAt(i, new Color(color).offsetHSL((chance(i, 1) - 0.5) * 0.05, 0, (chance(i, 2) - 0.5) * 0.08));
    });
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  const [bark, leaf, light] = dark ? ['#3a332b', '#2c5538', '#376844'] : ['#6d5138', '#3f7d3a', '#569447'];
  add(new CylinderGeometry(0.22, 0.34, 3.4, 7).rotateX(UPRIGHT).translate(0, 0, 1.7), bark, round);
  add(new IcosahedronGeometry(2.7, 1).scale(1, 1, 0.82).translate(0, 0, 4.9), leaf, round, true);
  add(new IcosahedronGeometry(1.9, 1).translate(1.5, 0.8, 5.9), light, round, true);
  add(new IcosahedronGeometry(1.7, 1).translate(-1.4, -0.9, 5.7), leaf, round, true);
  add(new CylinderGeometry(0.15, 0.26, 9, 7).rotateX(UPRIGHT).translate(0, 0, 4.5), bark, palms);
  for (let k = 0; k < 8; k++) {
    // One leaf: a flat cone that starts at the top of the stem and hangs outwards
    const blade = new ConeGeometry(0.42, 3.6, 4)
      .scale(1, 1, 0.16)
      .translate(0, 1.8, 0)
      .rotateX(k % 2 ? -0.42 : 0.12)
      .rotateZ((k / 8) * Math.PI * 2)
      .translate(0, 0, 9);
    add(blade, k % 2 ? leaf : light, palms, true);
  }
  return group;
}
