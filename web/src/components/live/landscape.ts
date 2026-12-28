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

/** Drawn countryside around the train. OpenStreetMap has the roads, water and houses, but no fields or trees. */

/** A point in metres east and north of the train's front. */
export interface Metres {
  x: number;
  y: number;
}
/** Something trees keep away from, with the free space on each side in metres. */
export interface Obstacle {
  line: Metres[];
  clear: number;
}

/** The same number between 0 and 1 for the same place, so the country does not change while the train moves. */
function chance(x: number, y: number, salt = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

const FIELD_W = 64;
const FIELD_H = 38;
const FIELDS = ['#8fbf5a', '#7db04e', '#a5c968', '#94b957', '#b9cf74', '#6fa348', '#d8c95a', '#a9b46a', '#86b75c'];
/** The ground of a town, where houses stand close together. */
const TOWN = ['#c9cdb9', '#c3c9b4', '#cfd0bf', '#bcc6ab'];
const TOWN_DARK = ['#262d30', '#232a2c', '#293134', '#222b29'];
const FIELDS_DARK = ['#1f3323', '#1b2e20', '#243a27', '#203524', '#293f2a', '#192a1e', '#3a3a22', '#2a3324', '#1e3322'];

/** Fields, or the plain ground of a town, seen from above. `east` and `north` are the world metres of the upper left corner, `size` the width in metres. */
export function paintFields(size: number, pixels: number, east: number, north: number, dark: boolean, town: boolean): string {
  const el = document.createElement('canvas');
  el.width = pixels;
  el.height = pixels;
  const c = el.getContext('2d')!;
  const m = pixels / size;
  const colors = town ? (dark ? TOWN_DARK : TOWN) : dark ? FIELDS_DARK : FIELDS;
  const corner = (i: number, j: number): [number, number] => {
    const x = (i + (chance(i, j, 1) - 0.5) * 0.45) * FIELD_W;
    const y = (j + (chance(i, j, 2) - 0.5) * 0.45) * FIELD_H;
    return [(x - east) * m, (north - y) * m];
  };
  const detailed = m > 1.5 && !town;
  for (let j = Math.floor((north - size) / FIELD_H) - 1; j <= north / FIELD_H + 1; j++) {
    for (let i = Math.floor(east / FIELD_W) - 1; i <= (east + size) / FIELD_W + 1; i++) {
      const corners = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
      c.save();
      c.beginPath();
      corners.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fillStyle = colors[Math.floor(chance(i, j, 3) * colors.length)];
      c.fill();
      // The low earth walls between the fields
      if (!town) {
        c.strokeStyle = dark ? '#34452f' : '#8a9a55';
        c.lineWidth = Math.max(1, 0.9 * m);
        c.stroke();
      }
      if (detailed) {
        c.clip();
        const [x0, y0] = corners[3];
        c.strokeStyle = dark ? 'rgba(255,255,255,.035)' : 'rgba(40,80,20,.1)';
        c.lineWidth = 0.35 * m;
        c.beginPath();
        const across = chance(i, j, 4) > 0.5;
        const reach = FIELD_W * 1.6 * m;
        for (let d = -reach; d < reach; d += 1.3 * m) {
          c.moveTo(across ? x0 + d : x0 - reach, across ? y0 - reach : y0 + d);
          c.lineTo(across ? x0 + d + reach * 0.1 : x0 + reach, across ? y0 + reach : y0 + d + reach * 0.08);
        }
        c.stroke();
      }
      c.restore();
    }
  }
  return el.toDataURL('image/jpeg', 0.85);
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
