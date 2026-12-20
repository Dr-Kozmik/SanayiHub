/** Kamera ve sahne ağırlıkları: ilerleme 0 = giriş, 1–5 = A–E. Saf işlevler, three.js gerektirmez. */
export interface View { x: number; y: number; dist: number; az: number; pitch: number }
export interface Weights { idle: number; links: number; move: number; energy: number; all: number }
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
/** Sahne ortasında bekler, aralarda geçer. */
const hold = (p: number) => Math.floor(p) + smooth((p % 1 - 0.18) / 0.64);

export const STORY: View[] = [
  { x: -640, y: 1225, dist: 1180, az: -28, pitch: 24 },
  { x: -850, y: 1230, dist: 620, az: -48, pitch: 34 },
  { x: -705, y: 1065, dist: 720, az: 14, pitch: 42 },
  { x: -600, y: 1370, dist: 960, az: 34, pitch: 50 },
  { x: -760, y: 1230, dist: 1050, az: -22, pitch: 56 },
  { x: -120, y: -260, dist: 10400, az: -14, pitch: 50 },
];
export const ALU: View = { x: -625, y: 1285, dist: 830, az: -16, pitch: 42 };

export function viewAt(p: number, list: View[] = STORY): View {
  const q = Math.max(0, Math.min(list.length - 1, p)); const h = Math.min(list.length - 1, hold(q)); const i = Math.min(list.length - 2, Math.floor(h)); const t = h - i; const [a, b] = [list[i]!, list[i + 1]!];
  const mix = (k: keyof View) => a[k] + (b[k] - a[k]) * t;
  // Uzaklık çarpımsal geçer: yakınlaşma hızı gözle eşit görünür.
  return { x: mix('x'), y: mix('y'), dist: a.dist * (b.dist / a.dist) ** t, az: mix('az') + Math.sin(q * 2 * Math.PI) * 2, pitch: mix('pitch') };
}
export function weightsAt(p: number): Weights {
  const at = (from: number, to: number) => smooth((p - from + 0.5) / 0.3) * (1 - smooth((p - to - 0.2) / 0.3));
  return { idle: at(1, 1), links: at(2, 2), move: at(3, 3), energy: at(4, 4), all: at(5, 6) };
}
/** Çokgen içinde mi (ışın testi). */
export function within([x, y]: [number, number], ring: [number, number][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = [ring[i]!, ring[j]!]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; }
  return inside;
}
/** Yol üzerinde s metredeki nokta ve yön. */
export function along(line: [number, number][], s: number): { x: number; y: number; angle: number } {
  let left = Math.max(0, s);
  for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i]!, line[i + 1]!]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (left <= d || i + 2 === line.length) { const t = d ? Math.min(1, left / d) : 0; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) }; } left -= d; }
  return { x: line[0]![0], y: line[0]![1], angle: 0 };
}
export const lengthOf = (line: [number, number][]) => line.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1]) : 0), 0);
