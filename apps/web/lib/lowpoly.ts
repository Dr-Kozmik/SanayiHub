/**
 * MapLibre üzerine three.js ile çizilen low-poly sanayi bölgesi (docs/design/lowpoly-map-v2.md).
 * Bina gövdeleri gerçek OSM tabanından yükselir; yükseklik, çatı, cephe, ağaç ve araçlar temsilidir.
 * Sahne birimi metre: x doğu, y kuzey, z yukarı. Sahne durağandır; yalnız kamera veya renk değişince çizilir.
 */
import type { CustomLayerInterface, Map as MapLibreMap } from 'maplibre-gl';
import * as THREE from 'three';

type P2 = [number, number];
type P3 = [number, number, number];
/** f: yükleme cephesinin kenar sırası, s: temsili yerleşime uygun. */
export interface SceneBuilding { id: string; k: string; r: P2[]; f?: number; s?: 1 }
export interface Scene {
  origin: P2; attribution: string; zone: P2[]; buildings: SceneBuilding[]; /** Boş parsellerdeki uydurma binalar; yalnız temsili modda. */ fill: SceneBuilding[];
  roads: { c: string; w: number; l: P2[] }[]; green: { k: string; r: P2[] }[]; trees: [number, number, number, number][];
  ground: Record<'asphalt' | 'curb' | 'verge' | 'apron' | 'vacant' | 'pad', P2[][][]>; marks: P2[][]; cross: [number, number, number, number][]; vehicles: [number, number, number, number][];
}
export interface Models { scale: number; models: Record<string, { p: string; c: string; t: string }> }
export interface Arc { from: P2; to: P2; fromZ: number; toZ: number; review: boolean }
export interface LowPolyCity {
  layer: CustomLayerInterface; paint: (roles: Map<string, string>) => void; arcs: (list: Arc[]) => void; heightOf: (id: string) => number;
  show: (group: 'demo' | 'fill', on: boolean) => void; stats: () => { calls: number; triangles: number }; dispose: () => void;
}

const CHUNK = 520;
const DETAIL_ZOOM = 14.6;
const TREE_ZOOM = 15.3;
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const rgb = (hex: string) => new THREE.Color(hex);
const [WALL, PLINTH, SLOPE, VENT, RIM, GLASS, DOOR, UNIT, LIGHT, PANEL, PANEL_EDGE] = ['#e4e8ed', '#a7b4c2', '#d3dbe6', '#c9d2dd', '#fbfcfd', '#263e53', '#64788c', '#d3dae2', '#a9bccd', '#27468c', '#e8edf3'].map(rgb) as [THREE.Color, ...THREE.Color[]] & THREE.Color[];
const NEUTRAL = ['#ffffff', '#f6f7fa', '#eef2f7', '#f8f4ee'];
/** Çatılarda hafif pastel çeşitlilik; sektör veya ölçüm anlamı taşımaz. */
const ROOF_TONES = ['#f6f8fb', '#bfd8f2', '#f3d3b8', '#c5e2cc', '#f4e3ae', '#eec4bd', '#d3cdee', '#b9dfe0'].map(rgb);

const area = (r: P2[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** Kenar yönlerine göre en küçük çevreleyen dikdörtgen; uzun eksen yerel x olur. */
function frame(ring: P2[]) {
  let best = { size: Infinity, angle: 0, cx: 0, cy: 0, l: 0, w: 0 };
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!; const t = Math.atan2(b[1] - a[1], b[0] - a[0]); const [c, s] = [Math.cos(t), Math.sin(t)];
    const xs = ring.map((p) => p[0] * c + p[1] * s), ys = ring.map((p) => -p[0] * s + p[1] * c);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; const [l, w] = [x1 - x0, y1 - y0];
    if (l * w < best.size - 0.01) { const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2]; best = { size: l * w, angle: l >= w ? t : t + Math.PI / 2, cx: mx * c - my * s, cy: mx * s + my * c, l: Math.max(l, w), w: Math.min(l, w) }; }
  });
  return best;
}
/** Poligonun x=c doğrusu üzerindeki dolu aralıkları (axis 1 ise y=c). */
function cuts(ring: P2[], c: number, axis: 0 | 1): P2[] {
  const o = axis ? 0 : 1; const v: number[] = [];
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; if (a[axis] > c !== b[axis] > c) v.push(a[o] + ((b[o] - a[o]) * (c - a[axis])) / (b[axis] - a[axis])); });
  v.sort((p, q) => p - q); const out: P2[] = []; for (let i = 0; i + 1 < v.length; i += 2) out.push([v[i]!, v[i + 1]!]); return out;
}
/** [a,b] şeridinin tamamında dolu kalan aralıklar: çatı elemanı tabanın dışına taşmaz. */
function strip(ring: P2[], a: number, b: number, axis: 0 | 1): P2[] {
  let out = cuts(ring, a, axis);
  for (const t of [0.25, 0.5, 0.75, 1]) { const next = cuts(ring, a + (b - a) * t, axis); out = out.flatMap(([p, q]) => next.flatMap(([r, s]): P2[] => (Math.min(q, s) - Math.max(p, r) > 3 ? [[Math.max(p, r), Math.min(q, s)]] : []))); }
  return out;
}
function inset(ring: P2[], d: number): P2[] {
  return ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length]!, b = ring[(i + 1) % ring.length]!;
    const [l1, l2] = [Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, Math.hypot(b[0] - p[0], b[1] - p[1]) || 1];
    const n1: P2 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1], n2: P2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2];
    const k = d / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
  });
}

/** Düz yüzeyli üçgen deposu; köşe başına 24 bayt. tint=1 yüzeyler bina rengini alır. */
export class Mesher {
  pos: number[] = []; nor: number[] = []; col: number[] = []; ranges: { id: string; start: number; end: number }[] = [];
  tri(a: P3, b: P3, c: P3, color: THREE.Color, tint: number) {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(x, y, z) || 1;
    for (const p of [a, b, c]) { this.pos.push(...p); this.nor.push((x / l) * 127, (y / l) * 127, (z / l) * 127, 0); this.col.push(color.r * 255, color.g * 255, color.b * 255, tint * 255); }
  }
  quad(a: P3, b: P3, c: P3, d: P3, color: THREE.Color, tint = 1) { this.tri(a, b, c, color, tint); this.tri(a, c, d, color, tint); }
  box(at: (x: number, y: number) => P2, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: THREE.Color, top = color, tint = 1) {
    const v = (x: number, y: number, z: number): P3 => [...at(x, y), z];
    this.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1), color, tint); this.quad(v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), v(x1, y0, z1), color, tint);
    this.quad(v(x1, y1, z0), v(x0, y1, z0), v(x0, y1, z1), v(x1, y1, z1), color, tint); this.quad(v(x0, y1, z0), v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), color, tint);
    this.quad(v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1), top, tint);
  }
  build() {
    const g = new THREE.BufferGeometry(); const n = this.pos.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true));
    g.setAttribute('shade', new THREE.BufferAttribute(new Uint8Array(this.col), 4, true)); g.setAttribute('paint', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true));
    g.computeBoundingSphere(); this.pos = []; this.nor = []; this.col = []; return g;
  }
}

/** Gövde ve çatı 'base', cephe/çatı ayrıntısı 'fine' ağına gider; fine uzakta çizilmez. */
export function building(base: Mesher, fine: Mesher, b: { id: string; ring: P2[]; kind: string; front?: number }, plainRoof = false): number {
  const ccw = area(b.ring) > 0; const ring = ccw ? b.ring : [...b.ring].reverse();
  const front = b.front === undefined ? -1 : ccw ? b.front : (2 * ring.length - 2 - b.front) % ring.length;
  const a = Math.abs(area(ring)); const f = frame(ring); const r = hash(b.id); const pick = hash(`${b.id}:çatı`);
  const h = b.kind === 'apartments' ? 16 : a < 300 ? 6 + r * 2.5 : a < 2500 ? 9.5 + r * 3.5 : 12 + Math.min(4.5, Math.sqrt(a) * 0.035) + r * 2;
  const ROOF = ROOF_TONES[plainRoof ? 0 : Math.floor(hash(`${b.id}:renk`) * ROOF_TONES.length)]!; const ROOF_SHADE = ROOF.clone().multiply(SLOPE!);
  const top = h + 0.8; const inner = inset(ring, 0.6); const starts = [base.pos.length / 3, fine.pos.length / 3];
  // İkinci yükleme cephesi: varsayılan kameraya (güneydoğu) bakan en uzun kenar
  let second = -1; let longest = 18; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]!; const len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (i !== front && len > longest && ((q[1] - p[1]) * 0.88 + (q[0] - p[0]) * 0.47) / len > 0.45) { longest = len; second = i; } });

  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!; const len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < 0.15) return;
    const [ux, uy] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
    const v = (d: number, z: number, out = 0): P3 => [p[0] + ux * d + uy * out, p[1] + uy * d - ux * out, z];
    const face = (x0: number, x1: number, z0: number, z1: number, out: number, c: THREE.Color, tint = 0) => fine.quad(v(x0, z0, out), v(x1, z0, out), v(x1, z1, out), v(x0, z1, out), c, tint);
    base.quad(v(0, 0), v(len, 0), v(len, top), v(0, top), WALL);
    const [ip, iq] = [inner[i]!, inner[(i + 1) % ring.length]!];
    base.quad([...p, top], [...q, top], [...iq, top], [...ip, top], RIM!); base.quad([...iq, h], [...ip, h], [...ip, top], [...iq, top], ROOF_SHADE);
    if (len < 5) return;
    face(0, len, 0, 0.7, 0.14, PLINTH!, 1);
    let free = 1.4; // kapılardan sonra pencerelerin başladığı yer
    const tall = h > 7; const sill = h - (tall ? 2.9 : 2.3);
    if (i === front || i === second) {
      const n = Math.max(1, Math.min(4, Math.floor(len / 13))); const [dw, gap] = [Math.min(4.4, len * 0.3), 1.7]; const dh = Math.min(4.5, h - 3.1);
      for (let k = 0; k < n; k++) { const x = 1.8 + k * (dw + gap); face(x - 0.28, x + dw + 0.28, 0, dh + 0.3, 0.2, RIM!, 1); face(x, x + dw, 0.1, dh, 0.32, DOOR!, 0.25); for (const z of [0.34, 0.67]) face(x, x + dw, dh * z - 0.06, dh * z + 0.06, 0.4, VENT!); }
      const end = 1.8 + n * (dw + gap) - gap;
      fine.quad(v(1.2, dh + 0.55, 0.1), v(end + 0.6, dh + 0.55, 0.1), v(end + 0.6, dh + 0.4, 2), v(1.2, dh + 0.4, 2), RIM!); fine.quad(v(1.2, dh + 0.4, 2), v(end + 0.6, dh + 0.4, 2), v(end + 0.6, dh + 0.55, 0.1), v(1.2, dh + 0.55, 0.1), RIM!);
      if (len - end > 7) { face(len - 5.2, len - 1.6, 0.1, 2.7, 0.3, GLASS!); fine.quad(v(len - 5.8, 3, 1.8), v(len - 1, 3, 1.8), v(len - 1, 3.1, 0.1), v(len - 5.8, 3.1, 0.1), RIM!); if (len - end > 16) for (let x = end + 2; x + 3.4 < len - 7; x += 4) face(x, x + 3.4, 1.3, 2.7, 0.3, GLASS!); }
      if (!tall) free = end + 1;
    }
    const run = len - free - 1.4; const n = Math.floor(run / 4.3);
    for (let k = 0; k < n; k++) { const x = free + (k * run) / n; face(x + 0.2, x + run / n - 0.2, sill, sill + 1.45, 0.26, GLASS!); }
  });
  for (const [x, y, z] of THREE.ShapeUtils.triangulateShape(inner.map((p) => new THREE.Vector2(...p)), []) as P3[]) base.tri([...inner[x]!, h], [...inner[y]!, h], [...inner[z]!, h], ROOF, 1);

  // ---- Çatı: yerel eksende, bina uzun eksenine paralel
  const [c, s] = [Math.cos(f.angle), Math.sin(f.angle)]; const at = (x: number, y: number): P2 => [f.cx + x * c - y * s, f.cy + x * s + y * c];
  const local = inner.map((p): P2 => [(p[0] - f.cx) * c + (p[1] - f.cy) * s, -(p[0] - f.cx) * s + (p[1] - f.cy) * c]); const v = (x: number, y: number, z: number): P3 => [...at(x, y), z];
  const style = a < 260 || f.w < 10 ? (pick < 0.45 ? 'gable' : 'flat') : pick < 0.4 ? 'saw' : pick < 0.68 ? 'gable' : 'flat';
  let peak = top;
  if (style === 'saw') {
    const n = Math.max(3, Math.round(f.l / 11)); const step = (f.l - 2) / n; const rise = Math.min(3.4, step * 0.3); peak = h + 0.3 + rise;
    for (let i = 0; i < n; i++) { const x0 = -f.l / 2 + 1 + i * step, x1 = x0 + step - 0.15; for (const [ya, yb] of strip(local, x0, x1, 0)) {
      const [y0, y1] = [ya + 0.5, yb - 0.5]; const [z0, z1] = [h + 0.3, peak]; const ridge = x0 + step * 0.72;
      base.quad(v(x0, y0, z0), v(ridge, y0, z1), v(ridge, y1, z1), v(x0, y1, z0), ROOF); base.quad(v(ridge, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(ridge, y1, z1), ROOF_SHADE);
      base.tri(v(x0, y0, z0), v(x1, y0, z0), v(ridge, y0, z1), WALL, 1); base.tri(v(x1, y1, z0), v(x0, y1, z0), v(ridge, y1, z1), WALL, 1);
      const on = (t: number): P2 => [x0 + (ridge - x0) * t, z0 + (z1 - z0) * t + 0.14]; const m = Math.floor((y1 - y0) / 9);
      for (let k = 0; k < m; k++) { const y = y0 + ((k + 0.5) * (y1 - y0)) / m; const [p, q] = [on(0.3), on(0.78)]; fine.quad(v(p[0], y - 1.1, p[1]), v(q[0], y - 1.1, q[1]), v(q[0], y + 1.1, q[1]), v(p[0], y + 1.1, p[1]), LIGHT!, 0.6); }
    } }
  } else if (style === 'gable') {
    const n = Math.max(1, Math.round((f.w - 2) / 24)); const step = (f.w - 1.6) / n; const rise = Math.min(3.4, step * 0.15 + 0.5); peak = h + 0.5 + rise;
    for (let i = 0; i < n; i++) { const y0 = -f.w / 2 + 0.8 + i * step, y1 = y0 + step - 0.1, ym = (y0 + y1) / 2; for (const [xa, xb] of strip(local, y0 + 0.2, y1 - 0.2, 1)) {
      const [x0, x1] = [xa + 0.3, xb - 0.3]; const [z0, z1] = [h + 0.5, peak];
      base.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, ym, z1), v(x0, ym, z1), ROOF); base.quad(v(x0, ym, z1), v(x1, ym, z1), v(x1, y1, z0), v(x0, y1, z0), ROOF_SHADE);
      base.tri(v(x0, y1, z0), v(x0, y0, z0), v(x0, ym, z1), WALL, 1); base.tri(v(x1, y0, z0), v(x1, y1, z0), v(x1, ym, z1), WALL, 1);
      const m = Math.floor((x1 - x0) / 10); const on = (t: number) => z0 + rise * t + 0.14;
      for (let k = 0; k < m; k++) { const x = x0 + ((k + 0.5) * (x1 - x0)) / m; const q = (ym - y0) * 0.5;
        fine.quad(v(x - 0.8, y0 + q * 0.5, on(0.25)), v(x + 0.8, y0 + q * 0.5, on(0.25)), v(x + 0.8, y0 + q * 1.5, on(0.75)), v(x - 0.8, y0 + q * 1.5, on(0.75)), LIGHT!, 0.6);
        fine.quad(v(x - 0.8, y1 - q * 1.5, on(0.75)), v(x + 0.8, y1 - q * 1.5, on(0.75)), v(x + 0.8, y1 - q * 0.5, on(0.25)), v(x - 0.8, y1 - q * 0.5, on(0.25)), LIGHT!, 0.6); }
    } }
  } else {
    const [dx, dy] = [13, 11]; const [nx, ny] = [Math.max(1, Math.floor((f.l - 4) / dx)), Math.max(1, Math.floor((f.w - 4) / dy))]; const solar = a > 450 && hash(`${b.id}:güneş`) < 0.32;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const [x, y] = [(i - (nx - 1) / 2) * dx, (j - (ny - 1) / 2) * dy]; if (!strip(local, x - 5, x + 5, 0).some(([p, q]) => p < y - 4 && q > y + 4)) continue;
      const u = hash(`${b.id}${i}.${j}`);
      if (solar && i < nx * 0.6 && j < Math.max(1, ny * 0.6)) { const z = (t: number) => h + 0.35 + t; for (let k = 0; k < 3; k++) { const yy = y - 4 + k * 2.8; fine.quad(v(x - 5, yy, z(0)), v(x + 5, yy, z(0)), v(x + 5, yy + 2.4, z(0.7)), v(x - 5, yy + 2.4, z(0.7)), PANEL!, 0); for (let g = 0; g <= 4; g++) fine.quad(v(x - 5 + g * 2.45, yy, z(0.06)), v(x - 4.88 + g * 2.45, yy, z(0.06)), v(x - 4.88 + g * 2.45, yy + 2.4, z(0.76)), v(x - 5 + g * 2.45, yy + 2.4, z(0.76)), PANEL_EDGE!, 0); } }
      else if (u < 0.3) fine.box(at, x - 1.7, x + 1.7, y - 1.3, y + 1.3, h, h + 1.7, UNIT!, RIM!);
      else if (u < 0.8) fine.box(at, x - 2.6, x + 2.6, y - 0.8, y + 0.8, h, h + 0.55, VENT!, LIGHT!);
    }
  }
  base.ranges.push({ id: b.id, start: starts[0]!, end: base.pos.length / 3 }); fine.ranges.push({ id: b.id, start: starts[1]!, end: fine.pos.length / 3 });
  return peak;
}

export function treeGeometry(kind: number, fine: boolean) {
  const m = new Mesher(); const [dark, light, bark] = [rgb('#78a94a'), rgb('#b9de7e'), rgb('#9c846b')] as [THREE.Color, THREE.Color, THREE.Color];
  const shade = (z: number) => dark.clone().lerp(light, Math.max(0, Math.min(1, z)));
  if (fine) for (let i = 0; i < 4; i++) { const [p, q] = [i, i + 1].map((k) => [Math.cos((k * Math.PI) / 2) * 0.045, Math.sin((k * Math.PI) / 2) * 0.045] as P2) as [P2, P2]; m.quad([...p, 0], [...q, 0], [...q, 0.3], [...p, 0.3], bark); }
  if (kind === 1) for (const [z0, z1, r] of (fine ? [[0.18, 0.62, 0.27], [0.42, 1, 0.2]] : [[0.15, 1, 0.26]]) as P3[]) { const n = fine ? 7 : 5; for (let i = 0; i < n; i++) { const p = (k: number): P3 => [Math.cos((k * 2 * Math.PI) / n) * r, Math.sin((k * 2 * Math.PI) / n) * r, z0]; m.tri(p(i), p(i + 1), [0, 0, z1], shade(0.15 + (i % 3) * 0.22), 1); } }
  else { const g = new THREE.IcosahedronGeometry(1, fine ? 1 : 0); const a = g.getAttribute('position'); const p = (i: number): P3 => { const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)]; const j = 0.9 + hash(`${x.toFixed(2)}${y.toFixed(2)}${z.toFixed(2)}`) * 0.2; return [x * 0.3 * j, y * 0.3 * j, 0.61 + z * 0.39 * j]; };
    for (let i = 0; i < a.count; i += 3) { const t = [p(i), p(i + 1), p(i + 2)] as [P3, P3, P3]; m.tri(...t, shade((t[0][2] + t[1][2] + t[2][2]) / 3 - 0.2 + hash(`${i}`) * 0.2), 1); } g.dispose(); }
  return m.build();
}

/** Araç gövdesi (Kenney Car Kit, CC0): tabanı z=0'da, ölçüsü metre; yerel +y ileri. */
export function vehicleGeometry(models: Models, name: string, [w, l, h]: P3) {
  const src = models.models[name]!; const bytes = (b: string) => Uint8Array.from(atob(b), (ch) => ch.charCodeAt(0)); const pos = new Int16Array(bytes(src.p).buffer); const col = bytes(src.c); const m = new Mesher(); const color = new THREE.Color();
  const p = (i: number): P3 => [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!];
  for (let i = 0; i < pos.length / 3; i += 3) m.tri(p(i), p(i + 1), p(i + 2), color.setRGB(col[i * 3]! / 255, col[i * 3 + 1]! / 255, col[i * 3 + 2]! / 255, THREE.SRGBColorSpace), 0);
  const g = m.build(); g.computeBoundingBox(); const box = g.boundingBox!; const size = box.getSize(new THREE.Vector3());
  return g.translate(0, 0, -box.min.z).scale(w / size.x, l / size.y, h / size.z);
}

export function createCity(scene: Scene, models: Models, demo: { id: string; ring: P2[] }[]): LowPolyCity {
  const world = new THREE.Scene(); const camera = new THREE.Camera(); const trash: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { trash.push(x); return x; };
  const material = keep(new THREE.MeshLambertMaterial());
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 shade;\nattribute vec4 paint;\nvarying vec3 vTone;').replace('#include <color_vertex>', '#include <color_vertex>\nvTone = mix(shade.rgb, shade.rgb * paint.rgb, shade.a);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTone;');
  };
  const heights = new Map<string, number>();

  const sky = new THREE.HemisphereLight('#ffffff', '#b4c1d2', 2.1); sky.position.set(0, 0, 1);
  const sun = new THREE.DirectionalLight('#fffaf0', 1.6); const toSun = new THREE.Vector3(-0.62, -0.44, 0.65).normalize(); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5; sun.shadow.radius = 2.5; sun.shadow.autoUpdate = false;
  world.add(sky, sun, sun.target);
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(9000, 9000)), keep(new THREE.ShadowMaterial({ color: '#33435c', opacity: 0.34, depthWrite: false })));
  floor.position.z = 0.3; floor.receiveShadow = true; world.add(floor);

  // ---- Binalar: bölge karelerine birleştirilir; kare başına en çok iki çizim çağrısı
  const painted: { attribute: THREE.BufferAttribute; ranges: Mesher['ranges'] }[] = []; const details: THREE.Object3D[] = [];
  const buildings = (list: Parameters<typeof building>[2][], parent: THREE.Object3D) => {
    const cells = new Map<string, [Mesher, Mesher]>();
    for (const b of list) { const key = `${Math.floor(b.ring[0]![0] / CHUNK)},${Math.floor(b.ring[0]![1] / CHUNK)}`; const cell = cells.get(key) ?? [new Mesher(), new Mesher()]; cells.set(key, cell as [Mesher, Mesher]); heights.set(b.id, building(cell[0]!, cell[1]!, b)); }
    for (const cell of cells.values()) cell.forEach((m, i) => { if (!m.pos.length) return; const g = keep(m.build()); const mesh = new THREE.Mesh(g, material); mesh.castShadow = i === 0; parent.add(mesh); if (i) details.push(mesh); painted.push({ attribute: g.getAttribute('paint') as THREE.BufferAttribute, ranges: m.ranges }); });
  };
  buildings(scene.buildings.map((b) => ({ id: b.id, ring: b.r, kind: b.k, front: b.f })), world);
  const groups = { demo: new THREE.Group(), fill: new THREE.Group() }; for (const g of Object.values(groups)) { g.visible = false; world.add(g); }
  buildings(demo.map((b) => ({ ...b, kind: 'demo', front: 0 })), groups.demo);
  buildings(scene.fill.map((b) => ({ id: b.id, ring: b.r, kind: b.k, front: b.f })), groups.fill);

  // ---- Ağaçlar: kare ve türe göre örneklenir, uzakta sade taç
  const near: THREE.Object3D[] = [], far: THREE.Object3D[] = [];
  const shapes = [0, 1].map((k) => [treeGeometry(k, true), treeGeometry(k, false)].map(keep)); const groves = new Map<string, Scene['trees']>();
  for (const t of scene.trees) { const key = `${Math.floor(t[0] / 800)},${Math.floor(t[1] / 800)},${t[2]}`; groves.set(key, [...(groves.get(key) ?? []), t]); }
  const tones = ['#ffffff', '#e9f3d8', '#d9ecc9', '#fbf6d5'].map(rgb);
  for (const list of groves.values()) {
    const matrices = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 16), 16); const paint = new THREE.InstancedBufferAttribute(new Uint8Array(list.length * 4), 4, true); const m = new THREE.Matrix4();
    list.forEach(([x, y, , s], i) => { m.makeRotationZ((x * 7 + y) % 6).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, 0).toArray(matrices.array, i * 16); const c = tones[Math.floor(hash(`${x},${y}`) * 4)]!; paint.setXYZW(i, c.r, c.g, c.b, 1); });
    shapes[list[0]![2]]!.forEach((shape, lod) => { const g = keep(new THREE.BufferGeometry()); for (const name of ['position', 'normal', 'shade']) g.setAttribute(name, shape.getAttribute(name)); g.setAttribute('paint', paint);
      const mesh = new THREE.InstancedMesh(g, material, list.length); mesh.instanceMatrix = matrices; mesh.castShadow = lod === 0; world.add(mesh); (lod ? far : near).push(mesh); });
  }

  // ---- Park etmiş araçlar (Kenney Car Kit, CC0): gerçek ölçüye yakın, hareketsiz
  (['truck', 'delivery', 'van'] as const).forEach((name, kind) => {
    const list = scene.vehicles.filter((x) => x[3] === kind); const src = models.models[name]; if (!src || !list.length) return;
    const bytes = (b: string) => Uint8Array.from(atob(b), (ch) => ch.charCodeAt(0)); const pos = new Int16Array(bytes(src.p).buffer); const col = bytes(src.c); const m = new Mesher(); const color = new THREE.Color();
    const p = (i: number): P3 => [pos[i * 3]! * models.scale, pos[i * 3 + 1]! * models.scale, pos[i * 3 + 2]! * models.scale];
    for (let i = 0; i < pos.length / 3; i += 3) m.tri(p(i), p(i + 1), p(i + 2), color.setRGB(col[i * 3]! / 255, col[i * 3 + 1]! / 255, col[i * 3 + 2]! / 255, THREE.SRGBColorSpace), 0);
    const g = keep(m.build()); g.computeBoundingBox(); const size = g.boundingBox!.getSize(new THREE.Vector3()); const low = g.boundingBox!.min.z; g.setAttribute('paint', new THREE.InstancedBufferAttribute(new Uint8Array(list.length * 4).fill(255), 4, true));
    const [w, l, h] = [[2.7, 9, 3.6], [2.4, 6.4, 2.9], [2.1, 5, 2.2]][kind]!; const scale = new THREE.Vector3(w! / size.x, l! / size.y, h! / size.z);
    const mesh = new THREE.InstancedMesh(g, material, list.length); list.forEach(([x, y, a], i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, 0.2).multiply(new THREE.Matrix4().makeRotationZ((a * Math.PI) / 180 + Math.PI / 2)).scale(scale).multiply(new THREE.Matrix4().makeTranslation(0, 0, -low))));
    mesh.castShadow = true; world.add(mesh); details.push(mesh);
  });

  // ---- Simbiyoz yayları: mavi gövde, beyaz dış çizgi, hedefte ok
  const arcGroup = new THREE.Group(); world.add(arcGroup);
  let shownArcs: Arc[] = []; let arcZoom = 16; let arcStarted = 0; let arcSignature='';
  let pulses: {mesh: THREE.Mesh; curve: THREE.CubicBezierCurve3; offset: number}[] = [];
  const clear = () => { arcGroup.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); arcGroup.clear(); pulses = []; };
  let map: MapLibreMap | null = null; let renderer: THREE.WebGLRenderer | null = null; let shadow = { x: Infinity, y: 0, span: 0 }; let last = { calls: 0, triangles: 0 };
  const M = 111_319.5; const lat = (scene.origin[1] * Math.PI) / 180; const unit = 1 / (2 * Math.PI * 6378137 * Math.cos(lat));
  const local = new THREE.Matrix4().makeTranslation((scene.origin[0] + 180) / 360, (1 - Math.log(Math.tan(Math.PI / 4 + lat / 2)) / Math.PI) / 2, 0).scale(new THREE.Vector3(unit, -unit, unit));
  const neutral = (id: string) => NEUTRAL[Math.floor(hash(`${id}:ton`) * NEUTRAL.length)]!;
  const paint = (roles: Map<string, string>) => {
    const c = new THREE.Color();
    for (const { attribute, ranges } of painted) { for (const r of ranges) { c.set(roles.get(r.id) ?? neutral(r.id)); for (let i = r.start; i < r.end; i++) attribute.setXYZW(i, c.r, c.g, c.b, 1); } attribute.needsUpdate = true; }
    map?.triggerRepaint();
  };
  paint(new Map());

  /** Yay kalınlığı ekranda sabit kalır; belirgin yakınlaşmada yeniden örülür. */
  const weave = (zoom: number) => {
      clear(); arcZoom = zoom; const px = (2 * Math.PI * 6378137 * Math.cos(lat)) / (512 * 2 ** zoom);
      for (const { from, to, fromZ, toZ, review } of shownArcs) {
        const d = Math.hypot(to[0] - from[0], to[1] - from[1]); if (d < 1) continue;
        const size = Math.min(2.7 * px, d * 0.03); const top = toZ + 14 + d * 0.3; const head = size * 5.5;
        const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(...from, fromZ), new THREE.Vector3(from[0] + (to[0] - from[0]) * 0.22, from[1] + (to[1] - from[1]) * 0.22, top), new THREE.Vector3(from[0] + (to[0] - from[0]) * 0.78, from[1] + (to[1] - from[1]) * 0.78, top), new THREE.Vector3(...to, toZ + 1));
        const stop = 1 - head / curve.getLength(); const n = review ? 14 : 1;
        for (const [grow, color, side] of [[1.55, '#ffffff', THREE.BackSide], [1, '#0f766e', THREE.FrontSide]] as const) {
          const mat = () => new THREE.MeshBasicMaterial({ color, side });
          for (let i = 0; i < n; i++) { const part = new THREE.CatmullRomCurve3(Array.from({ length: review ? 4 : 33 }, (_, k) => curve.getPointAt(((i + (k / (review ? 3 : 32)) * (review ? 0.62 : 1)) / n) * stop))); arcGroup.add(new THREE.Mesh(new THREE.TubeGeometry(part, review ? 4 : 48, size * grow, 8), mat())); }
          const cone = new THREE.Mesh(new THREE.ConeGeometry(size * 2.5 * (grow > 1 ? 1.28 : 1), head * (grow > 1 ? 1.22 : 1), 14), mat()); const tip = curve.getPointAt(1); const way = tip.clone().sub(curve.getPointAt(stop)).normalize();
          cone.position.copy(tip).addScaledVector(way, -head / 2); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way); arcGroup.add(cone);
        }
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const mesh = new THREE.Mesh(new THREE.SphereGeometry(size * 2.1, 10, 8), new THREE.MeshBasicMaterial({color:'#d1fae5', depthTest:true}));
          mesh.position.copy(curve.getPointAt(0)); arcGroup.add(mesh); pulses.push({mesh,curve,offset:(pulses.length*0.19)%1});
        }
      }
  };

  return {
    paint, heightOf: (id) => heights.get(id) ?? 10, stats: () => last,
    show(group, on) { if (groups[group].visible === on) return; groups[group].visible = on; shadow.x = Infinity; map?.triggerRepaint(); },
    arcs(list) { const signature=JSON.stringify(list); if(signature===arcSignature)return;arcSignature=signature;shownArcs = list; arcStarted = performance.now(); weave(map?.getZoom() ?? arcZoom); map?.triggerRepaint(); },
    dispose() { clear(); trash.forEach((x) => x.dispose()); sun.shadow.map?.dispose(); renderer?.dispose(); map = null; },
    layer: {
      id: 'city', type: 'custom', renderingMode: '3d',
      onAdd(m, gl) { map = m; renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl as WebGL2RenderingContext, antialias: true }); renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; },
      render(_gl, args) {
        if (!renderer || !map) return;
        const zoom = map.getZoom(); if (shownArcs.length && !map.isMoving() && Math.abs(zoom - arcZoom) > 0.5) weave(zoom); const fine = zoom >= DETAIL_ZOOM, trees = zoom >= TREE_ZOOM;
        for (const o of details) o.visible = fine; for (const o of near) o.visible = trees; for (const o of far) o.visible = !trees;
        // Gölge haritası bakılan alana oturur ve yalnız kamera belirgin kayınca yenilenir.
        const c = map.getCenter(); const [x, y] = [(c.lng - scene.origin[0]) * M * Math.cos(lat), (c.lat - scene.origin[1]) * M]; const span = Math.max(650, Math.min(3400, 900 * 2 ** (16 - zoom)));
        if (Math.hypot(x - shadow.x, y - shadow.y) > shadow.span * 0.2 || span > shadow.span * 1.5 || span < shadow.span / 1.8 || shadow.x === Infinity) {
          shadow = { x, y, span }; sun.target.position.set(x, y, 0); sun.position.copy(toSun).multiplyScalar(5000).add(sun.target.position); Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 500, far: 9500 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.needsUpdate = true;
        }
        camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]).multiply(local); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        const elapsed = performance.now() - arcStarted;
        for (const pulse of pulses) { pulse.mesh.visible = elapsed < 9000 && !matchMedia('(prefers-reduced-motion: reduce)').matches; if (pulse.mesh.visible) pulse.mesh.position.copy(pulse.curve.getPointAt((elapsed/2100+pulse.offset)%1)); }
        if (pulses.some(p=>p.mesh.visible)) map.triggerRepaint();
        // MapLibre owns the canvas size; sync Three's viewport with the actual drawing buffer after resize.
        renderer.resetState(); renderer.setViewport(0,0,_gl.drawingBufferWidth,_gl.drawingBufferHeight); renderer.setScissorTest(false); renderer.render(world, camera); last = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; renderer.resetState();
      },
    },
  };
}
