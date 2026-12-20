/**
 * Tanıtım sayfasının tek three.js sahnesi. Bina üreteci uygulamayla ortaktır (lib/lowpoly.ts); taban, yol ve sınır OSM'den,
 * roller, bağlantılar, rotalar ve enerji sınıfları örnek senaryodan gelir. Birim metre: x doğu, y kuzey, z yukarı.
 */
import * as THREE from 'three';
import { building, hash, Mesher, treeGeometry, vehicleGeometry, type Models } from '../lowpoly';
import { ALU, along, lengthOf, STORY, viewAt, weightsAt, within, type View } from './story';

type P2 = [number, number];
export type CastKey = 'juice' | 'feed' | 'alu' | 'foundry' | 'wood' | 'board' | 'cnc' | 'pack';
export type DemoKey = 'supply' | 'buyers' | 'energy' | 'network' | 'route';
export interface SceneData {
  attribution: string; core: [number, number, number]; cast: Record<CastKey, string>; routes: Record<'shared' | 'pomace' | 'wood' | 'pack', P2[]>; slab: P2[];
  buildings: { id: string; k: string; r: P2[]; f?: number }[]; asphalt: P2[][][]; curb: P2[][][]; apron: P2[][][]; green: P2[][][]; marks: P2[][]; cross: [number, number, number, number][];
  trees: [number, number, number, number][]; vehicles: [number, number, number, number][];
}
export interface Picked { id: string; cast?: CastKey; area: number; x: number; y: number }
export interface LandingScene {
  resize: (w: number, h: number, dpr: number) => void; story: (p: number, pair: 'pomace' | 'alu') => void; demo: (key: DemoKey | null) => void;
  turn: (dx: number) => void; pick: (x: number, y: number) => Picked | null; hover: (id: string | null) => void; project: (key: CastKey) => { x: number; y: number; show: boolean };
  frame: (now: number) => boolean; stats: () => { calls: number; triangles: number }; dispose: () => void;
}
export const PAGE = '#f4f6f5';
/** Enerji sınıfı: tek renk tonunda açıktan koyuya (ölçüm değil, örnek). */
export const ENERGY = ['#fbe3cf', '#f5bd8f', '#e88b4b', '#c65d1c'];
const C = { slab: '#e3e9e4', side: '#c7d0ca', asphalt: '#a9b2b3', curb: '#f2f4f3', apron: '#d3d9d7', green: '#b5d3a5', mark: '#f7f8f8', emerald: '#12a06a', forest: '#0c6b48', idle: '#e8b15c', flow: '#0b7d53' };
const PAIRS: [CastKey, CastKey][] = [['juice', 'feed'], ['alu', 'foundry'], ['wood', 'board'], ['pack', 'feed'], ['cnc', 'foundry']];
const DEMO: Record<DemoKey, { view: View; roles: Partial<Record<CastKey, string>>; pairs: number[]; energy?: boolean; routes?: (keyof SceneData['routes'])[] }> = {
  supply: { view: { x: -824, y: 1319, dist: 560, az: -34, pitch: 38 }, roles: { alu: C.forest }, pairs: [] },
  buyers: { view: ALU, roles: { alu: C.forest, foundry: C.emerald, cnc: C.emerald, pack: '#d9dedc' }, pairs: [1, 5] },
  energy: { view: { x: -700, y: 1230, dist: 1150, az: -20, pitch: 56 }, roles: {}, pairs: [], energy: true },
  network: { view: { x: -690, y: 1170, dist: 1120, az: 18, pitch: 48 }, roles: { juice: C.forest, alu: C.forest, wood: C.forest, pack: C.forest, cnc: C.forest, feed: C.emerald, foundry: C.emerald, board: C.emerald }, pairs: [0, 1, 2, 3, 4] },
  route: { view: { x: -600, y: 1380, dist: 900, az: 30, pitch: 54 }, roles: { alu: C.forest, cnc: C.forest, foundry: C.emerald }, pairs: [], routes: ['shared'] },
};
const pause = () => new Promise<void>((done) => { setTimeout(done, 0); });

export async function createLandingScene(canvas: HTMLCanvasElement, data: SceneData, models: Models, { lite, still }: { lite: boolean; still: boolean }, cancelled: () => boolean): Promise<LandingScene | null> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearAlpha(0); renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = THREE.PCFShadowMap;
  const world = new THREE.Scene(); world.fog = new THREE.Fog(PAGE, 1000, 3000); const camera = new THREE.PerspectiveCamera(26, 1, 10, 30000); camera.up.set(0, 0, 1);
  const trash: { dispose: () => void }[] = []; const keep = <T extends { dispose: () => void }>(x: T) => { trash.push(x); return x; };

  // ---- Bina renkleri dokudan okunur: renk değişimi köşe yazmadan, tek küçük doku güncellemesiyle olur
  const ids = data.buildings.map((b) => b.id); const index = new Map(ids.map((id, i) => [id, i])); const W = 32, H = Math.ceil((ids.length + 1) / 32);
  const texels = new Uint8Array(W * H * 4).fill(255); const tones = keep(new THREE.DataTexture(texels, W, H)); tones.magFilter = tones.minFilter = THREE.NearestFilter;
  const shader = (tinted: boolean) => {
    const m = keep(new THREE.MeshLambertMaterial());
    m.onBeforeCompile = (s) => {
      s.uniforms.tones = { value: tones };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 shade;\n${tinted ? 'attribute float bid;\nuniform sampler2D tones;' : ''}\nvarying vec3 vTone;`)
        .replace('#include <color_vertex>', `#include <color_vertex>\n${tinted ? `vec3 t = texture2D(tones, (vec2(mod(bid, ${W}.0), floor(bid / ${W}.0)) + 0.5) / vec2(${W}.0, ${H}.0)).rgb; vTone = mix(shade.rgb, shade.rgb * t * t, shade.a);` : 'vTone = shade.rgb;'}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTone;');
    };
    m.customProgramCacheKey = () => (tinted ? 'bina' : 'dogal'); return m;
  };
  const solid = shader(true), natural = shader(false);

  const sky = new THREE.HemisphereLight('#ffffff', '#b9c8c0', 2.15); sky.position.set(0, 0, 1);
  const sun = new THREE.DirectionalLight('#fff6e6', 1.65); const toSun = new THREE.Vector3(-0.66, -0.36, 0.62).normalize(); sun.castShadow = !lite;
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; sun.shadow.radius = 2.5; sun.shadow.autoUpdate = false; world.add(sky, sun, sun.target);

  // ---- Zemin: bölge sınırından kesilmiş bir maket tabanı
  const flat = (polys: P2[][][], color: string, z: number) => {
    const pos: number[] = []; const v = (r: P2[]) => r.map((p) => new THREE.Vector2(...p));
    for (const [outer, ...holes] of polys) { if (!outer) continue; const all = [outer, ...holes].flat(); for (const t of THREE.ShapeUtils.triangulateShape(v(outer), holes.map(v)) as number[][]) { const q = t.map((i) => all[i]!); const up = (q[1]![0] - q[0]![0]) * (q[2]![1] - q[0]![1]) - (q[1]![1] - q[0]![1]) * (q[2]![0] - q[0]![0]) > 0; for (const p of up ? q : [q[0]!, q[2]!, q[1]!]) pos.push(p[0], p[1], z); } }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const n = new Float32Array(pos.length); for (let i = 2; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const mesh = new THREE.Mesh(g, keep(new THREE.MeshLambertMaterial({ color }))); mesh.receiveShadow = true; world.add(mesh); return mesh;
  };
  flat([[data.slab]], C.slab, 0);
  const side = new Mesher(); const edge = new THREE.Color(C.side); const ccw = data.slab.reduce((s, a, i) => { const b = data.slab[(i + 1) % data.slab.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0;
  (ccw ? data.slab : [...data.slab].reverse()).forEach((a, i, r) => { const b = r[(i + 1) % r.length]!; side.quad([...a, -70], [...b, -70], [...b, 0], [...a, 0], edge, 0); });
  world.add(new THREE.Mesh(keep(side.build()), natural));
  flat(data.green, C.green, 0.12); flat(data.apron, C.apron, 0.2); flat(data.curb, C.curb, 0.28); flat(data.asphalt, C.asphalt, 0.4);
  const ribbon = (line: P2[], half: number, z: number, out: number[]) => line.forEach((b, i) => { if (!i) return; const a = line[i - 1]!; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const [nx, ny] = [(-(b[1] - a[1]) / d) * half, ((b[0] - a[0]) / d) * half]; out.push(a[0] - nx, a[1] - ny, z, b[0] - nx, b[1] - ny, z, b[0] + nx, b[1] + ny, z, a[0] - nx, a[1] - ny, z, b[0] + nx, b[1] + ny, z, a[0] + nx, a[1] + ny, z); });
  const paintLines = (pos: number[], color: string) => { const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const mesh = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ color }))); world.add(mesh); return mesh; };
  const dashes: number[] = [];
  for (const m of data.marks) { const len = lengthOf(m); for (let s = 4; s + 4 < len; s += 11) { const [a, b] = [along(m, s), along(m, s + 4)]; ribbon([[a.x, a.y], [b.x, b.y]], 0.22, 0.55, dashes); } }
  for (const [x, y, deg, w] of data.cross) { const a = (deg * Math.PI) / 180; const [c, s] = [Math.cos(a), Math.sin(a)]; for (let k = -w / 2 + 0.9; k < w / 2 - 0.4; k += 1.5) { const o: P2 = [x - s * k, y + c * k]; ribbon([[o[0] - c * 1.7, o[1] - s * 1.7], [o[0] + c * 1.7, o[1] + s * 1.7]], 0.4, 0.55, dashes); } }
  const details: THREE.Object3D[] = [paintLines(dashes, C.mark)];
  if (cancelled()) { dispose(); return null; }

  // ---- Binalar: çekirdekte tam ayrıntı, dışında yalnız gövde. Parça parça kurulur, ana iş parçacığı kilitlenmez
  const heights = new Map<string, number>(); const centers = new Map<string, P2>(); const areas = new Map<string, number>(); const cells = new Map<string, [Mesher, Mesher]>(); const nothing = new Mesher(); let since = performance.now();
  for (const b of data.buildings) {
    const c: P2 = [b.r.reduce((s, p) => s + p[0], 0) / b.r.length, b.r.reduce((s, p) => s + p[1], 0) / b.r.length]; const near = Math.hypot(c[0] - data.core[0], c[1] - data.core[1]) < data.core[2];
    const key = `${Math.floor(c[0] / 900)},${Math.floor(c[1] / 900)}`; const cell = cells.get(key) ?? [new Mesher(), new Mesher()]; cells.set(key, cell);
    centers.set(b.id, c); areas.set(b.id, Math.abs(b.r.reduce((s, p, i) => { const q = b.r[(i + 1) % b.r.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2);
    heights.set(b.id, building(cell[0], near ? cell[1] : nothing, { id: b.id, ring: b.r, kind: b.k, front: b.f }, true)); if (!near) { nothing.pos = []; nothing.nor = []; nothing.col = []; nothing.ranges = []; }
    if (performance.now() - since > 10) { await pause(); if (cancelled()) { dispose(); return null; } since = performance.now(); }
  }
  for (const cell of cells.values()) for (const [i, m] of cell.entries()) {
    if (!m.pos.length) continue; const n = m.pos.length / 3; const bid = new Float32Array(n); for (const r of m.ranges) bid.fill(index.get(r.id)!, r.start, r.end);
    const g = keep(m.build()); g.deleteAttribute('paint'); g.setAttribute('bid', new THREE.BufferAttribute(bid, 1)); const mesh = new THREE.Mesh(g, solid); mesh.castShadow = i === 0; mesh.receiveShadow = i === 0; world.add(mesh); if (i) details.push(mesh);
    await pause(); if (cancelled()) { dispose(); return null; }
  }
  for (const kind of [0, 1]) {
    const list = data.trees.filter((t) => t[2] === kind); if (!list.length) continue; const g = keep(treeGeometry(kind, !lite)); const mesh = new THREE.InstancedMesh(g, natural, list.length); const m = new THREE.Matrix4(); const c = new THREE.Color();
    list.forEach(([x, y, , s], i) => { mesh.setMatrixAt(i, m.makeRotationZ((x * 7 + y) % 6).scale(new THREE.Vector3(s * 1.15, s * 1.15, s * 1.15)).setPosition(x, y, 0)); mesh.setColorAt(i, c.set(['#ffffff', '#e3f0d4', '#cfe6c6', '#f3f2d2'][Math.floor(hash(`${x},${y}`) * 4)]!)); }); mesh.castShadow = true; keep(mesh); world.add(mesh); details.push(mesh);
  }
  const bodies = ([['truck', [2.9, 9.6, 3.9]], ['delivery', [2.5, 6.8, 3.1]], ['van', [2.2, 5.4, 2.4]]] as const).map(([name, size]) => keep(vehicleGeometry(models, name, [...size])));
  const place = (x: number, y: number, angle: number, s = 1) => new THREE.Matrix4().makeRotationZ(angle + Math.PI / 2).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, 0.45);
  bodies.forEach((g, kind) => { const list = data.vehicles.filter((v) => v[3] === kind); if (!list.length) return; const mesh = keep(new THREE.InstancedMesh(g, natural, list.length)); list.forEach(([x, y, a], i) => mesh.setMatrixAt(i, place(x, y, (a * Math.PI) / 180))); mesh.castShadow = true; world.add(mesh); details.push(mesh); });

  // ---- Bağlantı yayları: çizim aralığıyla uzar; üzerlerinde malzeme parçacıkları akar
  const spot = (id: string): [P2, number] => [centers.get(id)!, heights.get(id)!]; const castId = (k: CastKey) => data.cast[k];
  const lineMat = [keep(new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide })), keep(new THREE.MeshBasicMaterial({ color: C.emerald }))] as const;
  const arc = (from: string, to: string, size: number) => {
    const [[a, za], [b, zb]] = [spot(from), spot(to)]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); const top = Math.max(za, zb) + 18 + d * 0.3; const q = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(...a, za), new THREE.Vector3(...q(0.22), top), new THREE.Vector3(...q(0.78), top), new THREE.Vector3(...b, zb + size * 2.5));
    const group = new THREE.Group(); const tubes = [1.6, 1].map((grow, i) => { const g = keep(new THREE.TubeGeometry(curve, 56, size * grow, 7)); const mesh = new THREE.Mesh(g, lineMat[i as 0 | 1]); group.add(mesh); return mesh; });
    const cones = [1.3, 1].map((grow, i) => { const mesh = new THREE.Mesh(keep(new THREE.ConeGeometry(size * 2.7 * grow, size * 6 * grow, 14)), lineMat[i as 0 | 1]); group.add(mesh); return mesh; });
    const beads = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(size * 2, 1)), keep(new THREE.MeshLambertMaterial({ color: C.flow })), 4); keep(beads); group.add(beads); group.visible = false; world.add(group);
    const up = new THREE.Vector3(0, 1, 0); const m = new THREE.Matrix4();
    return (t: number, flow: number) => {
      group.visible = t > 0.01; if (!group.visible) return; const full = tubes[0]!.geometry.index!.count; for (const tube of tubes) tube.geometry.setDrawRange(0, Math.floor((full / 6) * t * 0.97) * 6);
      const tip = curve.getPoint(t); const way = curve.getTangent(Math.max(0.02, t)); cones.forEach((c) => { c.position.copy(tip).addScaledVector(way, -size * 2.6); c.quaternion.setFromUnitVectors(up, way); });
      for (let i = 0; i < 4; i++) { const s = (flow + i / 4) % 1; const p = curve.getPoint(s * 0.94); beads.setMatrixAt(i, m.makeScale(s < t ? 1 : 0, s < t ? 1 : 0, s < t ? 1 : 0).setPosition(p)); } beads.instanceMatrix.needsUpdate = true;
    };
  };
  const arcs = [...PAIRS, ['alu', 'cnc'] as const].map(([a, b]) => arc(castId(a), castId(b), 1.9));
  // Bölge ağı: örnek görünüm için seçilmiş büyük tesisler
  const big = ids.filter((id) => areas.get(id)! > 4200).sort((a, b) => hash(a) - hash(b)); const net: ReturnType<typeof arc>[] = []; const nodes = new Set<string>();
  for (let i = 0; i < big.length && net.length < (lite ? 16 : 26); i++) { const [c] = spot(big[i]!); const to = big.find((id, j) => { if (j <= i || nodes.has(id)) return false; const [p] = spot(id); const d = Math.hypot(p[0] - c[0], p[1] - c[1]); return d > 500 && d < 1700; }); if (to) { net.push(arc(big[i]!, to, 8.5)); nodes.add(big[i]!); nodes.add(to); } }

  // ---- Rotalar ve hareketli araçlar
  const routeMat = keep(new THREE.MeshBasicMaterial({ color: C.emerald })); const lines = Object.entries(data.routes).map(([name, line]) => { const pos: number[] = []; ribbon(line, 1.5, 0.75, pos); const mesh = paintLines(pos, C.emerald); mesh.material = routeMat; mesh.visible = false; return { name: name as keyof SceneData['routes'], line, length: lengthOf(line), mesh, count: pos.length / 3, shown: 0 }; });
  const fleet = lines.flatMap((r) => [0, 1, ...(r.name === 'shared' ? [2] : [])].map((k) => ({ r, offset: k / (r.name === 'shared' ? 3 : 2) + hash(r.name) })));
  const trucks = keep(new THREE.InstancedMesh(bodies[0]!, natural, fleet.length)); trucks.frustumCulled = false; world.add(trucks);

  // ---- Durum
  const castOf = new Map(Object.entries(data.cast).map(([k, id]) => [id, k as CastKey])); const target = ids.map(() => new THREE.Color('#ffffff')); const now = ids.map(() => new THREE.Color('#ffffff'));
  const level = ids.map((id) => { const c = centers.get(id)!; const size = areas.get(id)!; if (size < 900 || Math.hypot(c[0] - data.core[0], c[1] - data.core[1]) > data.core[2] || hash(`${id}:veri`) < 0.22) return -1; return Math.min(3, Math.floor(hash(`${id}:enerji`) * 2.6 + Math.min(1.4, size / 9000))); });
  let mode: DemoKey | 'none' | null = null; let progress = 0; let pair: 'pomace' | 'alu' = 'pomace'; let hovered: string | null = null; let dirty = true; let last = 0; let twist = 0; let spin = 0; let flow = 0; let size = { w: 1, h: 1 };
  let shadow = { span: 0, x: 0, y: 0 }; const view: View = { ...STORY[0]! }; let shift = { x: 0, y: 0 }; const grown = arcs.map(() => 0); const netGrown = { v: 0 }; let info = { calls: 0, triangles: 0 }; const tmp = new THREE.Color();
  const plan = (): { view: View; pairs: number[]; routes: (keyof SceneData['routes'])[]; net: boolean } => {
    const roles = new Map<string, string>(); let energy = false; let out: { view: View; pairs: number[]; routes: (keyof SceneData['routes'])[]; net: boolean };
    if (mode) { const d = mode === 'none' ? null : DEMO[mode]; for (const [k, c] of Object.entries(d?.roles ?? {})) roles.set(castId(k as CastKey), c); energy = !!d?.energy; out = { view: d?.view ?? { x: -690, y: 1200, dist: 1250, az: -24, pitch: 44 }, pairs: d?.pairs ?? [], routes: d?.routes ?? [], net: false }; }
    else {
      const w = weightsAt(progress); const on = (v: number) => v > 0.5; const which = pair === 'pomace' ? 0 : 1; const v = viewAt(progress);
      if (w.links > 0 && pair === 'alu') { const t = Math.min(1, w.links); for (const k of ['x', 'y', 'dist', 'az', 'pitch'] as const) v[k] += (ALU[k] - STORY[2]![k]) * t; }
      if (on(w.idle)) for (const k of Object.keys(data.cast) as CastKey[]) roles.set(castId(k), C.idle);
      if (on(w.links)) { roles.set(castId(PAIRS[which]![0]), C.forest); roles.set(castId(PAIRS[which]![1]), C.emerald); }
      if (on(w.move)) for (const [k, c] of [['alu', C.forest], ['cnc', C.forest], ['foundry', C.emerald]] as const) roles.set(castId(k), c);
      if (on(w.all)) { nodes.forEach((id) => roles.set(id, C.emerald)); }
      energy = on(w.energy); out = { view: v, pairs: on(w.links) ? [which] : [], routes: on(w.move) ? ['shared', 'pomace'] : [], net: on(w.all) };
    }
    ids.forEach((id, i) => { const lv = level[i]!; target[i]!.set(id === hovered ? '#8fd0b1' : energy && lv >= 0 ? ENERGY[lv]! : roles.get(id) ?? ['#ffffff', '#f7f9f8', '#f1f5f3'][i % 3]!); });
    return out;
  };
  const ease = (a: number, b: number, dt: number, rate: number) => (still ? b : a + (b - a) * (1 - Math.exp(-dt * rate)));

  function frame(time: number) {
    const dt = Math.min(0.1, last ? (time - last) / 1000 : 0.016); last = time; const p = plan(); let moving = dirty; dirty = false;
    // Kaydırma konumu zaten süreklidir; kamera onu kısa bir gecikmeyle izler.
    for (const k of ['x', 'y', 'dist', 'az', 'pitch'] as const) { const goal = p.view[k]; const next = ease(view[k], goal, dt, mode ? 3.2 : 7); if (Math.abs(next - goal) > (k === 'az' || k === 'pitch' ? 0.02 : view.dist * 0.0004)) moving = true; view[k] = next; }
    if (Math.abs(spin) > 0.01) { twist += spin; spin *= 0.9; moving = true; } 
    // Metin yanda dururken sahnenin odağı boş alana kaydırılır.
    const wide = size.w >= 1000; const hero = mode ? 0 : 1 - Math.min(1, Math.max(0, progress * 1.6)); const want = wide ? { x: (mode ? 0 : 0.17 + hero * 0.03) * size.w, y: hero * 0.3 * size.h } : { x: 0, y: (mode ? 0 : 0.25 * hero - 0.16 * (1 - hero)) * size.h };
    if (!mode && progress > 4.6 && wide) want.x *= 0.9; shift = { x: ease(shift.x, want.x, dt, 6), y: ease(shift.y, want.y, dt, 6) }; if (Math.abs(shift.x - want.x) + Math.abs(shift.y - want.y) > 0.6) moving = true;
    let recolor = false; now.forEach((c, i) => { const t = target[i]!; const far = Math.abs(c.r - t.r) + Math.abs(c.g - t.g) + Math.abs(c.b - t.b); if (far < 0.004) return; recolor = true; if (still || far < 0.02) c.copy(t); else c.lerp(t, 1 - Math.exp(-dt * 6)); tmp.copy(c); texels.set([Math.sqrt(tmp.r) * 255, Math.sqrt(tmp.g) * 255, Math.sqrt(tmp.b) * 255, 255], i * 4); });
    if (recolor) { tones.needsUpdate = true; moving = true; }
    const alive = p.pairs.length > 0 || p.net || p.routes.length > 0 || (!mode && progress < 0.6); if (!still && alive) { flow += dt; moving = true; }
    arcs.forEach((draw, i) => { const goal = p.pairs.includes(i) ? 1 : 0; const t = ease(grown[i]!, goal, dt, goal ? 2.4 : 7); grown[i] = Math.abs(t - goal) < 0.004 ? goal : t; if (grown[i] !== goal) moving = true; if (moving) draw(grown[i]!, flow * 0.22); });
    { const goal = p.net ? 1 : 0; const t = ease(netGrown.v, goal, dt, goal ? 1.6 : 8); netGrown.v = Math.abs(t - goal) < 0.004 ? goal : t; if (netGrown.v !== goal) moving = true; if (moving) net.forEach((draw, i) => draw(Math.min(1, Math.max(0, netGrown.v * 1.6 - (i / net.length) * 0.6)), flow * 0.12 + i * 0.13)); }
    lines.forEach((r) => { const goal = p.routes.includes(r.name) ? 1 : 0; const t = ease(r.shown, goal, dt, goal ? 2 : 8); r.shown = Math.abs(t - goal) < 0.004 ? goal : t; if (r.shown !== goal) moving = true; r.mesh.visible = r.shown > 0.01; r.mesh.geometry.setDrawRange(0, Math.floor((r.count / 6) * r.shown) * 6); });
    if (!moving) return false;

    const driving = !mode || !!p.routes.length; fleet.forEach(({ r, offset }, i) => { const s = ((offset + (flow * 17) / r.length) % 1) * r.length; const here = along(r.line, s), ahead = along(r.line, Math.min(r.length, s + 7)); const angle = Math.hypot(ahead.x - here.x, ahead.y - here.y) > 0.5 ? Math.atan2(ahead.y - here.y, ahead.x - here.x) : here.angle; const edgeFade = Math.min(1, s / 12, (r.length - s) / 12); const shown = driving && (!mode || p.routes.includes(r.name)); trucks.setMatrixAt(i, place(here.x + Math.sin(angle) * 2.6, here.y - Math.cos(angle) * 2.6, angle, shown ? Math.max(0.01, edgeFade) * 1.7 : 0)); }); trucks.instanceMatrix.needsUpdate = true;

    const az = ((view.az + twist) * Math.PI) / 180, pitch = (view.pitch * Math.PI) / 180; const ratio = size.h / size.w; const dist = view.dist * (mode ? Math.max(1, Math.min(1.8, ratio * 1.4)) : wide ? 1 : Math.min(2, 1.05 + Math.max(0, ratio - 1) * 0.78));
    camera.position.set(view.x + Math.sin(az) * Math.cos(pitch) * dist, view.y - Math.cos(az) * Math.cos(pitch) * dist, Math.sin(pitch) * dist); camera.lookAt(view.x, view.y, 0);
    camera.near = dist * 0.08; camera.far = dist * 9; camera.setViewOffset(size.w, size.h, -shift.x, -shift.y, size.w, size.h); const fog = world.fog as THREE.Fog; const open = Math.min(1, Math.max(0, (view.dist - 2200) / 3000)); fog.near = dist * (1.15 - hero * 0.18 + open * 2); fog.far = dist * (2.5 - hero * 0.75 + open * 6);
    const fine = dist < 3600; for (const o of details) o.visible = fine;
    if (!lite) { const span = Math.max(420, Math.min(3300, view.dist * 0.62)); if (span > shadow.span * 1.35 || span < shadow.span / 1.7 || Math.hypot(view.x - shadow.x, view.y - shadow.y) > shadow.span * 0.22) { shadow = { span: span * 1.15, x: view.x, y: view.y }; sun.target.position.set(view.x, view.y, 0); sun.position.copy(toSun).multiplyScalar(6000).add(sun.target.position); const s = shadow.span; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 500, far: 12000 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.needsUpdate = true; } }
    else { sun.position.copy(toSun).multiplyScalar(1000); }
    renderer.render(world, camera); info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; return true;
  }
  const at = new THREE.Vector3(); const ray = new THREE.Raycaster();
  function dispose() { trash.forEach((x) => x.dispose()); sun.shadow.map?.dispose(); renderer.dispose(); }
  return {
    resize(w, h, dpr) { size = { w, h }; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; dirty = true; },
    story(p, which) { if (mode) { mode = null; twist = 0; } progress = p; pair = which; if (p > 0.6) twist *= 0.9; dirty = true; },
    demo(key) { mode = key ?? 'none'; twist = 0; dirty = true; },
    turn(dx) { spin = -dx * 0.06; dirty = true; },
    hover(id) { if (hovered !== id) { hovered = id; dirty = true; } },
    pick(x, y) {
      ray.setFromCamera(new THREE.Vector2((x / size.w) * 2 - 1, 1 - (y / size.h) * 2), camera); const { origin, direction } = ray.ray; if (direction.z >= 0) return null;
      for (let z = 18; z >= 0; z -= 1.5) { const t = (z - origin.z) / direction.z; const p: P2 = [origin.x + direction.x * t, origin.y + direction.y * t]; const hit = data.buildings.find((b) => heights.get(b.id)! >= z && Math.hypot(centers.get(b.id)![0] - p[0], centers.get(b.id)![1] - p[1]) < 260 && within(p, b.r)); if (hit) return { id: hit.id, cast: castOf.get(hit.id), area: areas.get(hit.id)!, x, y }; }
      return null;
    },
    project(key) { const [c, z] = spot(castId(key)); at.set(c[0], c[1], z + 3).project(camera); return { x: ((at.x + 1) / 2) * size.w, y: ((1 - at.y) / 2) * size.h, show: at.z < 1 && Math.abs(at.x) < 1.05 && Math.abs(at.y) < 1.05 }; },
    frame, stats: () => info, dispose,
  };
}
