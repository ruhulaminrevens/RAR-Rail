/** Drawn fields, because OpenStreetMap has hardly any of the country between the towns. */

/** The same number between 0 and 1 for the same place, so the country does not change while the train moves. */
export function chance(x: number, y: number, salt = 0): number {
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
