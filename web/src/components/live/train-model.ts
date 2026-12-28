import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector3,
  type Material,
} from 'three';

/** A coach as drawn: its letters on the side, and whether it has the wide sealed windows of an AC coach. */
export interface CoachLook {
  code: string;
  kind: 'ac' | 'chair' | 'service';
}

/** A place on the track in metres east and north of the train's front, with the direction of travel in radians. */
export interface TrackPoint {
  x: number;
  y: number;
  forward: number;
}

/** All lengths are in metres. */
export const COACH_LENGTH = 20;
export const COACH_STEP = 21;
export const BOGIE_AT = 6.8;
const HALF_WIDTH = 1.55;
const FLOOR = 1.05;
const EAVE = 3.35;
const ROOF = 4.1;
const WHEEL = 0.46;
const GAUGE = 0.75;
/** Ballast, sleeper and rail under the wheels. */
const RAIL_TOP = 0.52;

const GREEN = '#0b6b45';
const RED = '#c8262f';
const CREAM = '#f3ead2';
const YELLOW = '#f5b52e';

function canvas(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  paint(el.getContext('2d')!);
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const paint = (color: string, more: ConstructorParameters<typeof MeshLambertMaterial>[0] = {}) => new MeshLambertMaterial({ color, ...more });

/** The windows of one coach side as [left, width] in metres from the front end. */
function windowsOf(kind: CoachLook['kind']): Array<[number, number]> {
  if (kind === 'service') return [3, 5.2, 13.4, 15.6].map((x) => [x, 1.2]);
  const [count, width] = kind === 'ac' ? [8, 1.45] : [12, 0.92];
  const step = 14.8 / count;
  return Array.from({ length: count }, (_, i) => [2.6 + i * step + (step - width) / 2, width]);
}

function sideMaterial(look: CoachLook, name: string, dark: boolean): Material {
  const [w, h] = [2048, 236];
  const m = w / COACH_LENGTH;
  const up = (metres: number) => h - metres * m;
  const glass = (c: CanvasRenderingContext2D, color: string) => {
    c.fillStyle = color;
    for (const [x, width] of windowsOf(look.kind)) {
      c.beginPath();
      c.roundRect(x * m, up(1.85), width * m, 0.88 * m, 9);
      c.fill();
    }
    for (const x of [1.05, 18.25]) c.fillRect(x * m, up(1.9), 0.42 * m, 0.72 * m);
  };
  const map = canvas(w, h, (c) => {
    c.fillStyle = GREEN;
    c.fillRect(0, 0, w, h);
    c.fillStyle = CREAM;
    c.fillRect(0, up(2.0), w, 1.18 * m);
    c.fillStyle = RED;
    c.fillRect(0, up(0.74), w, 0.2 * m);
    // Doors at both ends
    for (const x of [0.75, 17.95]) {
      c.fillStyle = '#08543a';
      c.fillRect(x * m, up(2.14), 1.02 * m, 2.14 * m);
      c.strokeStyle = '#e9e2cf';
      c.lineWidth = 3;
      c.strokeRect(x * m, up(2.14), 1.02 * m, 2.14 * m);
      c.fillStyle = '#e8edf0';
      c.fillRect((x - 0.12) * m, up(1.7), 4, 1.2 * m);
      c.fillRect((x + 1.1) * m, up(1.7), 4, 1.2 * m);
    }
    // Rubber around the glass, then the glass with a slanted reflection
    c.fillStyle = '#39444c';
    for (const [x, width] of windowsOf(look.kind)) {
      c.beginPath();
      c.roundRect(x * m - 5, up(1.85) - 5, width * m + 10, 0.88 * m + 10, 12);
      c.fill();
    }
    glass(c, dark ? '#ffdf9e' : '#1c3344');
    if (!dark) {
      c.fillStyle = 'rgba(190,220,238,.32)';
      for (const [x, width] of windowsOf(look.kind)) {
        c.beginPath();
        c.moveTo((x + width * 0.45) * m, up(1.85));
        c.lineTo((x + width * 0.8) * m, up(1.85));
        c.lineTo((x + width * 0.45) * m, up(0.97));
        c.lineTo((x + width * 0.1) * m, up(0.97));
        c.fill();
      }
    }
    if (look.kind === 'chair') {
      // Two panes per window
      c.fillStyle = '#39444c';
      for (const [x, width] of windowsOf(look.kind)) c.fillRect((x + width / 2) * m - 2, up(1.85), 4, 0.88 * m);
    }
    c.fillStyle = '#fff';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = `700 ${0.4 * m}px "Anek Bangla Variable", sans-serif`;
    c.fillText(name, w / 2, up(0.28));
    if (look.code) for (const x of [3.4, 16.6]) c.fillText(look.code, x * m, up(0.28));
  });
  const lit = dark ? canvas(w, h, (c) => glass(c, '#ffd587')) : null;
  return new MeshLambertMaterial(lit ? { map, emissiveMap: lit, emissive: '#ffffff', emissiveIntensity: 0.95 } : { map });
}

/** The outline of a body seen from its end: straight sides and a rounded roof. */
function profile(half: number, bottom: number, eave: number, top: number): Shape {
  const shape = new Shape();
  shape.moveTo(-half, bottom);
  shape.lineTo(half, bottom);
  shape.lineTo(half, eave);
  shape.bezierCurveTo(half * 0.96, eave + (top - eave) * 0.75, half * 0.5, top, 0, top);
  shape.bezierCurveTo(-half * 0.5, top, -half * 0.96, eave + (top - eave) * 0.75, -half, eave);
  shape.closePath();
  return shape;
}

/** Extrudes an outline along the train, from `back` to `front`. */
function along(shape: Shape, back: number, front: number): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, { depth: front - back, bevelEnabled: false, curveSegments: 10 });
  // The outline stands up and its depth points backwards
  return geometry.rotateX(Math.PI / 2).translate(0, front, 0);
}

function part(parent: Group, geometry: BufferGeometry, material: Material | Material[], x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const box = (width: number, length: number, height: number) => new BoxGeometry(width, length, height);

/** Everything the coaches share, made once per scene. */
function makeParts(dark: boolean) {
  const steel = paint('#3a4147');
  const black = paint('#1d2226');
  const roof = paint('#aab4b9');
  const wheel = new CylinderGeometry(WHEEL, WHEEL, 0.14, 20).rotateZ(Math.PI / 2);
  const rim = new CylinderGeometry(WHEEL * 0.6, WHEEL * 0.6, 0.16, 16).rotateZ(Math.PI / 2);
  const bogie = (axles: number[]): Group => {
    const group = new Group();
    const length = axles[axles.length - 1] - axles[0];
    for (const side of [-1, 1]) {
      part(group, box(0.16, length + 0.9, 0.26), steel, side * 1.0, 0, 0.6);
      for (const y of axles) {
        part(group, wheel, black, side * GAUGE, y, WHEEL);
        part(group, rim, paint('#7d868c'), side * (GAUGE + 0.02), y, WHEEL);
        part(group, box(0.22, 0.34, 0.3), black, side * 1.06, y, 0.5);
      }
    }
    part(group, box(1.9, 0.5, 0.24), steel, 0, 0, 0.62);
    return group;
  };
  return { steel, black, roof, bogie, lamp: new MeshBasicMaterial({ color: dark ? '#fff3c4' : '#fffbe6' }) };
}
type Parts = ReturnType<typeof makeParts>;

function shadow(length: number, dark: boolean): Mesh {
  const texture = canvas(64, 256, (c) => {
    c.filter = 'blur(7px)';
    c.fillStyle = '#000';
    c.fillRect(14, 12, 36, 232);
  });
  const mesh = new Mesh(new PlaneGeometry(6.4, length + 2), new MeshBasicMaterial({ map: texture, transparent: true, opacity: dark ? 0.55 : 0.4, depthWrite: false }));
  mesh.position.set(-0.9, 0, 0.05 - RAIL_TOP);
  return mesh;
}

function coach(look: CoachLook, name: string, parts: Parts, dark: boolean): Group {
  const group = new Group();
  const half = COACH_LENGTH / 2;
  const height = EAVE - FLOOR;
  const side = sideMaterial(look, name, dark);
  for (const s of [-1, 1]) {
    const wall = part(group, new PlaneGeometry(COACH_LENGTH, height), side, s * HALF_WIDTH, 0, FLOOR + height / 2);
    // Upright, facing outwards, with the text the right way round
    wall.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, s, 0), new Vector3(0, 0, 1), new Vector3(s, 0, 0)));
  }
  part(group, along(profile(HALF_WIDTH + 0.03, EAVE - 0.02, EAVE, ROOF), -half, half), parts.roof);
  const end = new ShapeGeometry(profile(HALF_WIDTH, FLOOR, EAVE, ROOF), 10);
  const endPaint = paint('#0a5a3b', { side: DoubleSide });
  for (const s of [-1, 1]) {
    part(group, end, endPaint, 0, s * (half - 0.01)).rotation.x = Math.PI / 2;
    part(group, box(1.15, 0.5, 2.15), parts.black, 0, s * (half + 0.22), FLOOR + 1.12);
    part(group, box(0.22, 0.7, 0.2), parts.steel, 0, s * (half + 0.2), 0.86);
    group.add(parts.bogie([-1.2, 1.2]).translateY(s * BOGIE_AT));
  }
  part(group, box(2.8, COACH_LENGTH, 0.18), parts.black, 0, 0, FLOOR - 0.08);
  part(group, box(2.3, 3.4, 0.55), parts.steel, 0, 1.6, 0.68);
  part(group, box(2.1, 2, 0.45), parts.black, 0, -2.4, 0.72);
  if (look.kind === 'chair')
    for (let y = -8; y <= 8; y += 3.2) part(group, new CylinderGeometry(0.2, 0.26, 0.24, 12).rotateX(Math.PI / 2), parts.steel, 0, y, ROOF + 0.06);
  else
    for (const y of [-6.4, 6.4]) {
      part(group, box(1.7, 3, 0.34), paint('#8d989e'), 0, y, ROOF + 0.02);
      for (const d of [-0.7, 0.7]) part(group, new CylinderGeometry(0.5, 0.5, 0.06, 20).rotateX(Math.PI / 2), parts.black, 0, y + d, ROOF + 0.2);
    }
  group.add(shadow(COACH_LENGTH, dark));
  return group;
}

function engine(number: string, parts: Parts, dark: boolean): Group {
  const group = new Group();
  const green = paint(GREEN);
  const yellow = paint(YELLOW);
  const glass = dark ? new MeshBasicMaterial({ color: '#ffdf9e' }) : paint('#16293a');
  // Frame and walkway
  part(group, box(3, 18.6, 0.3), yellow, 0, 0, 1.2);
  part(group, box(2.2, 4.6, 0.62), parts.black, 0, 0, 0.74);
  for (const s of [-1, 1]) {
    group.add(parts.bogie([-1.7, 0, 1.7]).translateY(s * 6));
    part(group, box(3, 0.24, 0.72), paint(RED), 0, s * 9.3, 1.0);
    for (const x of [-0.9, 0.9]) part(group, new CylinderGeometry(0.2, 0.2, 0.4, 16), parts.steel, x, s * 9.55, 1.05);
  }
  part(group, box(2.6, 0.5, 0.42), parts.steel, 0, 9.2, 0.52);
  // Long hood with grilles
  const [back, front] = [-8.7, 3.9];
  const [w, h] = [1536, 270];
  const m = w / (front - back);
  const hood = canvas(w, h, (c) => {
    c.fillStyle = GREEN;
    c.fillRect(0, 0, w, h);
    c.fillStyle = YELLOW;
    c.fillRect(0, h * 0.62, w, h * 0.13);
    for (const [x, width, top, height] of [
      [0.5, 2.6, 0.1, 0.44],
      [3.6, 0.9, 0.12, 0.42],
      [4.7, 0.9, 0.12, 0.42],
      [5.8, 0.9, 0.12, 0.42],
      [6.9, 0.9, 0.12, 0.42],
      [10.2, 1.9, 0.1, 0.44],
    ]) {
      c.fillStyle = '#08402c';
      c.fillRect(x * m, h * top, width * m, h * height);
      c.fillStyle = '#2c7d5c';
      for (let y = h * top + 6; y < h * (top + height) - 3; y += 11) c.fillRect(x * m + 5, y, width * m - 10, 3);
    }
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${0.8 * m}px "Anek Bangla Variable", sans-serif`;
    c.fillText(number, 9.0 * m, h * 0.36);
  });
  const hoodSide = new MeshLambertMaterial({ map: hood });
  for (const s of [-1, 1]) {
    const wall = part(group, new PlaneGeometry(front - back, 2.2), hoodSide, s * 1.1, (front + back) / 2, 2.45);
    wall.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, s, 0), new Vector3(0, 0, 1), new Vector3(s, 0, 0)));
    // Handrail along the walkway
    part(group, new CylinderGeometry(0.03, 0.03, front - back, 6), parts.lamp, s * 1.42, (front + back) / 2, 2.3);
    for (let y = back; y <= front; y += 2.1) part(group, box(0.05, 0.05, 1), parts.lamp, s * 1.42, y, 1.8);
  }
  part(group, along(profile(1.1, 1.35, 3.5, 3.85), back + 0.01, front), green).scale.x = 0.99;
  for (const y of [-7.2, -5.4, -3.6]) {
    part(group, new CylinderGeometry(0.72, 0.78, 0.2, 24).rotateX(Math.PI / 2), parts.steel, 0, y, 3.92);
    part(group, new CylinderGeometry(0.6, 0.6, 0.02, 24).rotateX(Math.PI / 2), parts.black, 0, y, 4.03);
  }
  part(group, box(0.7, 1.3, 0.3), parts.black, 0, 0.4, 3.95);
  // Cab
  part(group, along(profile(1.5, 1.35, 3.55, 4.15), 3.9, 7), green);
  part(group, along(profile(1.56, 3.5, 3.58, 4.22), 3.8, 7.25), yellow);
  for (const s of [-1, 1]) {
    for (const y of [4.75, 6.05]) part(group, box(0.04, 1.02, 0.8), glass, s * 1.5, y, 3.0);
    part(group, box(0.05, 3.1, 0.24), yellow, s * 1.49, 5.45, 2.0);
    part(group, box(0.98, 0.05, 0.74), glass, s * 0.68, 7.01, 3.1);
  }
  // Nose
  part(group, along(profile(1.12, 1.35, 2.35, 2.62), 7, 9), green);
  part(group, box(2.26, 0.04, 0.34), yellow, 0, 9.01, 1.72);
  for (const s of [-1, 1])
    part(group, new CircleGeometry(0.17, 20).rotateX(-Math.PI / 2).rotateZ(0), parts.lamp, s * 0.62, 9.04, 2.18).material = new MeshBasicMaterial({
      color: '#fff6cf',
      side: DoubleSide,
    });
  for (const s of [-1, 1]) part(group, new CylinderGeometry(0.17, 0.17, 0.1, 18), parts.lamp, s * 0.22, 7.27, 3.86);
  group.add(shadow(18.6, dark));
  return group;
}

/** A strip along the track, `profile` being [metres to the right, height] from left to right. */
function strip(points: TrackPoint[], outline: Array<[number, number]>): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  points.forEach((p, i) => {
    for (const [side, z] of outline) positions.push(p.x + Math.cos(p.forward) * side, p.y - Math.sin(p.forward) * side, z);
    if (!i) return;
    const n = outline.length;
    for (let k = 1; k < n; k++) {
      const [a, b] = [(i - 1) * n + k - 1, i * n + k - 1];
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const SLEEPER_STEP = 0.65;

function track(points: TrackPoint[], dark: boolean): Group {
  const group = new Group();
  part(
    group,
    strip(points, [
      [-2.5, 0.02],
      [-1.6, 0.26],
      [1.6, 0.26],
      [2.5, 0.02],
    ]),
    paint(dark ? '#4a4f52' : '#b3aa9c', { side: DoubleSide }),
  );
  const steel = paint(dark ? '#a3adb3' : '#7a6a5d', { side: DoubleSide });
  for (const at of [-GAUGE, GAUGE])
    part(
      group,
      strip(points, [
        [at - 0.05, 0.34],
        [at - 0.05, RAIL_TOP],
        [at + 0.05, RAIL_TOP],
        [at + 0.05, 0.34],
      ]),
      steel,
    );
  const places: Matrix4[] = [];
  const [one, up] = [new Vector3(1, 1, 1), new Vector3(0, 0, 1)];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const count = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / SLEEPER_STEP));
    for (let k = 0; k < count; k++)
      places.push(
        new Matrix4().compose(
          new Vector3(a.x + ((b.x - a.x) * k) / count, a.y + ((b.y - a.y) * k) / count, 0.31),
          new Quaternion().setFromAxisAngle(up, -a.forward),
          one,
        ),
      );
  }
  const sleepers = new InstancedMesh(box(2.5, 0.24, 0.12), paint(dark ? '#6d6660' : '#6b5a4b'), places.length);
  places.forEach((m, i) => sleepers.setMatrixAt(i, m));
  sleepers.frustumCulled = false;
  group.add(sleepers);
  return group;
}

/** The scene around the front of the train. `move` puts the train on its track. */
export function buildScene(number: string, name: string, looks: CoachLook[], dark: boolean) {
  const scene = new Scene();
  scene.add(new AmbientLight('#ffffff', dark ? 0.7 : 1.1), new HemisphereLight('#e6f3ff', '#b7ab95', dark ? 0.6 : 1.3));
  const sun = new DirectionalLight(dark ? '#b9d4ff' : '#fff3dc', dark ? 0.8 : 2.1);
  sun.position.set(0.7, -0.5, 1);
  scene.add(sun);
  const parts = makeParts(dark);
  const vehicles = [engine(number, parts, dark), ...looks.map((look) => coach(look, name, parts, dark))];
  scene.add(...vehicles);
  let rails: Group | null = null;
  return {
    scene,
    /** `bogies` holds the front and back bogie of every vehicle, the engine first. */
    move(bogies: Array<[TrackPoint, TrackPoint]>) {
      vehicles.forEach((vehicle, i) => {
        const [front, back] = bogies[i];
        vehicle.position.set((front.x + back.x) / 2, (front.y + back.y) / 2, RAIL_TOP);
        vehicle.rotation.z = -Math.atan2(front.x - back.x, front.y - back.y);
      });
    },
    layTrack(line: TrackPoint[]) {
      if (rails) {
        scene.remove(rails);
        rails.traverse((o) => o instanceof Mesh && o.geometry.dispose());
      }
      rails = track(line, dark);
      scene.add(rails);
    },
  };
}
