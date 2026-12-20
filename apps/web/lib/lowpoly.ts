/**
 * MapLibre üzerine three.js ile çizilen low-poly şehir.
 * Bina tabanları ve yollar OpenStreetMap'ten; model, yükseklik, renk, ağaç ve araçlar temsilidir (Kenney, CC0).
 * Sahne birimi metre: x doğu, y kuzey, z yukarı.
 */
import type { CustomLayerInterface, Map as MapLibreMap } from 'maplibre-gl';
import * as THREE from 'three';

type P2 = [number, number];
export interface Scene {
  origin: P2; attribution: string; zone: P2[];
  buildings: { id: string; k: string; r: P2[] }[]; roads: { c: string; w: number; l: P2[] }[]; green: { k: string; r: P2[] }[]; trees: [number, number, number, number][];
}
export interface Models { scale: number; models: Record<string, { p: string; c: string; t: string }> }
export interface Arc { from: P2; to: P2; review: boolean }

const ROOFS = ['#ff6f61', '#ffb733', '#16b8a6', '#4a90ff', '#8f74f4', '#57c46c', '#ff8fb0', '#f58a5b', '#2fb4e0', '#f2c744'];
const MUTED = '#f1edf6';
const TREES = ['tree_default', 'tree_cone', 'tree_fat', 'tree_simple', 'tree_palmTall'];
const LEAVES = ['#58b95f', '#2f9e6b', '#8fce58', '#3fb489', '#4cba6a'];
const FACTORIES = ['building-a', 'building-b', 'building-d', 'building-e', 'building-g', 'building-k', 'building-m', 'building-p', 'building-r', 'building-s', 'building-t'];
const rgb = (hex: string) => new THREE.Color(hex);
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
const bytes = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));

function inside([x, y]: P2, ring: P2[]) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = [ring[i]!, ring[j]!]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
const area = (r: P2[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** Kenar yönlerine göre en küçük çevreleyen dikdörtgen. */
function frame(ring: P2[]) {
  let best = { size: Infinity, angle: 0, cx: 0, cy: 0, l: 0, w: 0 };
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!; const t = Math.atan2(b[1] - a[1], b[0] - a[0]); const [c, s] = [Math.cos(t), Math.sin(t)];
    const xs = ring.map((p) => p[0] * c + p[1] * s), ys = ring.map((p) => -p[0] * s + p[1] * c);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const [l, w] = [x1 - x0, y1 - y0];
    if (l * w < best.size - 0.01) { const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2]; best = { size: l * w, angle: l >= w ? t : t + Math.PI / 2, cx: mx * c - my * s, cy: mx * s + my * c, l: Math.max(l, w), w: Math.min(l, w) }; }
  });
  return best;
}

/** tint=1 köşeler örnek/bina rengine boyanır; duvar, cam ve kapı kendi rengini korur. */
function cityMaterial(focus: { value: number }) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFocus = focus;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tint;\nattribute vec3 paint;\nuniform float uFocus;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        vec3 own = mix(color, vec3(dot(color, vec3(0.3, 0.59, 0.11))) * 0.3 + 0.68, uFocus * 0.6);
        vColor.rgb = mix(own, color * paint, tint);`);
  };
  return m;
}

export interface LowPolyCity { layer: CustomLayerInterface; paint: (roles: Map<string, string> | null) => void; arcs: (list: Arc[]) => void; heightOf: (id: string) => number; dispose: () => void }

export function createCity(scene: Scene, models: Models, extra: { id: string; ring: P2[] }[], animate: boolean): LowPolyCity {
  const world = new THREE.Scene();
  const camera = new THREE.Camera();
  const focus = { value: 0 };
  const material = cityMaterial(focus);
  const heights = new Map<string, number>();
  const baseColor = new Map<string, THREE.Color>();

  world.add(new THREE.HemisphereLight('#fff6ea', '#8d93d8', 1.75));
  world.children[0]!.position.set(0, 0, 1);
  const sun = new THREE.DirectionalLight('#fff0d4', 2.5);
  sun.position.set(-1700, -1500, 2600); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -3100, right: 3100, top: 3100, bottom: -3100, near: 100, far: 7000 });
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1.2; sun.shadow.intensity = 0.5; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
  world.add(sun, sun.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), new THREE.ShadowMaterial({ color: '#3b3f86', opacity: 0.55, depthWrite: false }));
  ground.position.z = 0.4; ground.receiveShadow = true; world.add(ground);

  // ---- Kenney modelleri
  const geometry = new Map<string, { geo: THREE.BufferGeometry; size: THREE.Vector3; mid: THREE.Vector3 }>();
  const model = (name: string) => {
    let g = geometry.get(name);
    if (!g) {
      const src = models.models[name]!;
      const pos = new Int16Array(bytes(src.p).buffer); const col = bytes(src.c); const linear = new Float32Array(col.length); const c = new THREE.Color();
      for (let i = 0; i < col.length; i += 3) { c.setRGB(col[i]! / 255, col[i + 1]! / 255, col[i + 2]! / 255, THREE.SRGBColorSpace).toArray(linear, i); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos, (v) => v * models.scale), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(linear, 3));
      geo.setAttribute('tint', new THREE.BufferAttribute(Float32Array.from(bytes(src.t)), 1));
      geo.computeVertexNormals(); geo.computeBoundingBox();
      const b = geo.boundingBox!; g = { geo, size: b.getSize(new THREE.Vector3()), mid: new THREE.Vector3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.min.z) };
      geometry.set(name, g);
    }
    return g;
  };
  const queue = new Map<string, { m: THREE.Matrix4; owner: string | null; color: THREE.Color }[]>();
  const put = (name: string, x: number, y: number, z: number, angle: number, s: THREE.Vector3, owner: string | null, color: THREE.Color) => {
    const { mid } = model(name);
    const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(angle)).multiply(new THREE.Matrix4().makeScale(s.x, s.y, s.z)).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z));
    const list = queue.get(name) ?? []; list.push({ m, owner, color }); queue.set(name, list);
  };
  const even = (v: number) => new THREE.Vector3(v, v, v);

  // ---- Büyük ve düzensiz tabanlar: tabanı birebir izleyen gövde + çatı elemanları
  const verts: number[] = [], colors: number[] = [], tints: number[] = [], ranges: { id: string; start: number; end: number }[] = [];
  const [WALL, PLINTH, GLASS, DOOR, WHITE, DARK] = ['#fff4e2', '#cfc6d8', '#5fc9f5', '#ffb42b', '#ffffff', '#d9d9d9'].map(rgb) as THREE.Color[];
  type P3 = [number, number, number];
  const tri = (a: P3, b: P3, c: P3, col: THREE.Color, t: number) => { for (const p of [a, b, c]) { verts.push(...p); colors.push(col.r, col.g, col.b); tints.push(t); } };
  const quad = (a: P3, b: P3, c: P3, d: P3, col: THREE.Color, t = 0) => { tri(a, b, c, col, t); tri(a, c, d, col, t); };
  const hall = (id: string, input: P2[], f: ReturnType<typeof frame>, h: number) => {
    const ring = area(input) > 0 ? input : [...input].reverse();
    const start = verts.length / 3;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!; const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.2) return;
      const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const strip = (from: number, to: number, z0: number, z1: number, out: number, col: THREE.Color, t = 0) => { const p = (d: number, z: number): P3 => [a[0] + ux * d + uy * out, a[1] + uy * d - ux * out, z]; quad(p(from, z0), p(to, z0), p(to, z1), p(from, z1), col, t); };
      strip(0, len, 0, 1.6, 0, PLINTH!); strip(0, len, 1.6, h - 2.6, 0, WALL!); strip(0, len, h - 2.6, h + 1.2, 0.5, WHITE!, 1);
      if (len > 14) { const n = Math.floor((len - 6) / 9); const gap = len / n;
        for (let k = 0; k < n; k++) { const d = (k + 0.5) * gap; if (k % 3 === 1) strip(d - 3, d + 3, 0.2, Math.min(6.2, h - 4), 0.4, DOOR!); else strip(d - 2.6, d + 2.6, h * 0.42, h * 0.42 + 2.6, 0.35, GLASS!); } }
    });
    const shape = ring.map((p) => new THREE.Vector2(...p));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(shape, []) as [number, number, number][]) tri([...ring[a]!, h], [...ring[b]!, h], [...ring[c]!, h], DARK!, 1);
    const [c, s] = [Math.cos(f.angle), Math.sin(f.angle)]; const at = (x: number, y: number): P2 => [f.cx + x * c - y * s, f.cy + x * s + y * c];
    const style = hash(`${id}s`); const [dx, dy] = [15, 24]; const [nx, ny] = [Math.floor((f.l - 6) / dx), Math.floor((f.w - 6) / dy)];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const [x, y] = [(i - (nx - 1) / 2) * dx, (j - (ny - 1) / 2) * dy]; const [a, b] = [dx / 2 - 0.6, dy / 2 - 1.5];
      if (![[-a, -b], [a, -b], [a, b], [-a, b]].every(([p, q]) => inside(at(x + p!, y + q!), ring))) continue;
      const v = (p: number, q: number, z: number): P3 => [...at(x + p, y + q), z]; const pick = hash(`${id}${i}.${j}`);
      if (style < 0.5) { // testere dişi çatı
        quad(v(-a, -b, h), v(a, -b, h), v(a, b, h), v(-a, b, h), DARK!, 1); quad(v(a, -b, h), v(a, b, h), v(-a, b, h + 5), v(-a, -b, h + 5), WHITE!, 1); quad(v(-a, b, h), v(-a, -b, h), v(-a, -b, h + 5), v(-a, b, h + 5), GLASS!);
        tri(v(-a, -b, h), v(a, -b, h), v(-a, -b, h + 5), WALL!, 0); tri(v(a, b, h), v(-a, b, h), v(-a, b, h + 5), WALL!, 0);
      } else if (style < 0.75) { if (pick < 0.7) put('solar-panel-landscape-group', ...at(x, y), h, f.angle, new THREE.Vector3(8.4, 18, 10), id, rgb('#ffffff')); }
      else if (pick < 0.16) put('detail-tank', ...at(x, y), h, f.angle, even(13), id, rgb(DOOR!.getStyle()));
      else if (pick < 0.3) put('chimney-medium', ...at(x, y), h, 0, even(9), id, rgb('#ffffff'));
      else if (pick < 0.8) { quad(v(-4, -8, h + 0.5), v(4, -8, h + 0.5), v(4, 8, h + 0.5), v(-4, 8, h + 0.5), GLASS!); }
    }
    ranges.push({ id, start, end: verts.length / 3 });
  };

  for (const b of [...scene.buildings.map((x) => ({ id: x.id, ring: x.r, kind: x.k })), ...extra.map((x) => ({ ...x, kind: 'demo' }))]) {
    const f = frame(b.ring); const a = Math.abs(area(b.ring)); const r = hash(b.id);
    baseColor.set(b.id, b.kind === 'mosque' ? rgb('#16b8a6') : rgb(ROOFS[Math.floor(r * ROOFS.length)]!));
    const h = b.kind === 'apartments' ? 15 : Math.min(21, 7 + Math.sqrt(a) * 0.12 + r * 3);
    if (b.kind !== 'demo' && (a / f.size < 0.82 || f.w > 58 || a < 90)) { hall(b.id, b.ring, f, h); heights.set(b.id, h + 5); continue; }
    const n = Math.max(1, Math.round(f.l / (f.w * 1.75))); const cell = f.l / n; let top = 0;
    for (let i = 0; i < n; i++) {
      const options = [0, 1, 2, 3].map((k) => FACTORIES[Math.floor(hash(`${b.id}${i}${k}`) * FACTORIES.length)]!);
      const fit = (m: string) => { const { size } = model(m); return Math.abs(Math.log(cell / f.w / (size.x / size.y))); };
      const name = options.sort((p, q) => fit(p) - fit(q))[0]!; const { size } = model(name);
      const [sx, sy] = [cell / size.x, f.w / size.y]; const sz = Math.max(7, Math.min(b.kind === 'demo' ? 40 : 30, ((sx + sy) / 2) * size.z * 0.78)) / size.z;
      const d = (i - (n - 1) / 2) * cell; top = Math.max(top, sz * size.z);
      put(name, f.cx + d * Math.cos(f.angle), f.cy + d * Math.sin(f.angle), 0, f.angle + (r > 0.5 ? Math.PI : 0), new THREE.Vector3(sx, sy, sz), b.id, baseColor.get(b.id)!);
    }
    heights.set(b.id, top);
    if (b.kind === 'demo') { // örnek parselin çevresine yük kapları
      const off = f.w / 2 + 13; for (let i = 0; i < 4; i++) { const d = -f.l / 2 + 14 + i * 11; put(`shipping-container-${'abc'[i % 3]}`, f.cx + d * Math.cos(f.angle) - off * Math.sin(f.angle), f.cy + d * Math.sin(f.angle) + off * Math.cos(f.angle), 0, f.angle, even(4.4), null, rgb('#ffffff')); }
    }
  }
  for (const [x, y, k, s] of scene.trees) put(TREES[k]!, x, y, 0, (x * 7 + y) % 6, even(s), null, rgb(LEAVES[k]!));

  const instanced: { mesh: THREE.InstancedMesh; paint: THREE.InstancedBufferAttribute; owners: (string | null)[]; colors: THREE.Color[] }[] = [];
  for (const [name, list] of queue) {
    const geo = model(name).geo.clone(); const paint = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3); geo.setAttribute('paint', paint);
    const mesh = new THREE.InstancedMesh(geo, material, list.length); mesh.castShadow = true; mesh.frustumCulled = false;
    list.forEach((x, i) => { mesh.setMatrixAt(i, x.m); x.color.toArray(paint.array, i * 3); });
    instanced.push({ mesh, paint, owners: list.map((x) => x.owner), colors: list.map((x) => x.color) }); world.add(mesh);
  }
  const halls = new THREE.BufferGeometry();
  halls.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); halls.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); halls.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 1));
  const hallPaint = new THREE.Float32BufferAttribute(new Float32Array(verts.length), 3); halls.setAttribute('paint', hallPaint); halls.computeVertexNormals();
  const hallMesh = new THREE.Mesh(halls, material); hallMesh.castShadow = true; hallMesh.frustumCulled = false; world.add(hallMesh);

  // ---- Temsili araç trafiği
  const paths = scene.roads.filter((r) => ['trunk', 'tertiary', 'unclassified', 'primary'].includes(r.c)).map((r) => {
    const acc = [0]; for (let i = 1; i < r.l.length; i++) acc.push(acc[i - 1]! + Math.hypot(r.l[i]![0] - r.l[i - 1]![0], r.l[i]![1] - r.l[i - 1]![1])); return { l: r.l, acc, len: acc.at(-1)! };
  }).filter((p) => p.len > 220);
  const traffic = animate ? ['truck', 'delivery', 'van'].map((name, k) => {
    const geo = model(name).geo.clone(); const count = 14; geo.setAttribute('paint', new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3));
    const mesh = new THREE.InstancedMesh(geo, material, count); mesh.frustumCulled = false; world.add(mesh);
    return { mesh, cars: Array.from({ length: count }, (_, i) => ({ path: paths[Math.floor(hash(`${name}${i}`) * paths.length)]!, offset: hash(`${i}${name}`) * 900, speed: 13 + hash(`v${k}${i}`) * 9 })) };
  }) : [];
  const drive = (t: number) => { for (const { mesh, cars } of traffic) { cars.forEach(({ path, offset, speed }, i) => {
    const d = (offset + t * speed) % path.len; let k = 1; while (k < path.acc.length - 1 && path.acc[k]! < d) k++;
    const [a, b] = [path.l[k - 1]!, path.l[k]!]; const seg = path.acc[k]! - path.acc[k - 1]! || 1; const u = (d - path.acc[k - 1]!) / seg; const [dx, dy] = [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
    const s = 4.6 * Math.max(0.001, Math.min(1, d / 25, (path.len - d) / 25));
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(a[0] + dx * seg * u + dy * 2.6, a[1] + dy * seg * u - dx * 2.6, 0.6).multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(dy, dx) + Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(s, s, s)));
  }); mesh.instanceMatrix.needsUpdate = true; } };

  // ---- Eşleşme yayları: kaynak → hedef
  const arcGroup = new THREE.Group(); world.add(arcGroup);
  let flows: { curve: THREE.Curve<THREE.Vector3>; dots: THREE.Mesh[] }[] = [];
  const clear = () => { arcGroup.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); arcGroup.clear(); flows = []; };
  const flow = (t: number) => { for (const { curve, dots } of flows) dots.forEach((dot, i) => dot.position.copy(curve.getPoint((t * 0.22 + i / dots.length) % 1))); };

  let map: MapLibreMap | null = null; let renderer: THREE.WebGLRenderer | null = null; let timer = 0; let moving = false;
  const origin = { x: (scene.origin[0] + 180) / 360, y: (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (scene.origin[1] * Math.PI) / 360))) / 360 };
  const unit = 1 / (2 * Math.PI * 6378137 * Math.cos((scene.origin[1] * Math.PI) / 180));
  const local = new THREE.Matrix4().makeTranslation(origin.x, origin.y, 0).scale(new THREE.Vector3(unit, -unit, unit));

  const paint = (roles: Map<string, string> | null) => {
    focus.value = roles ? 1 : 0;
    const of = (id: string) => (roles ? rgb(roles.get(id) ?? MUTED) : baseColor.get(id)!);
    for (const g of instanced) { g.owners.forEach((o, i) => { if (o) of(o).toArray(g.paint.array, i * 3); }); g.paint.needsUpdate = true; }
    for (const r of ranges) { const c = of(r.id); for (let i = r.start; i < r.end; i++) c.toArray(hallPaint.array, i * 3); }
    hallPaint.needsUpdate = true; map?.triggerRepaint();
  };
  paint(null);

  return {
    paint, heightOf: (id) => heights.get(id) ?? 12,
    arcs(list) {
      clear();
      for (const { from, to, review } of list) {
        const d = Math.hypot(to[0] - from[0], to[1] - from[1]); const top = 45 + d * 0.34; const color = review ? '#f08c00' : '#1556e8';
        const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(...from, 24), new THREE.Vector3(from[0] + (to[0] - from[0]) * 0.2, from[1] + (to[1] - from[1]) * 0.2, top * 1.3), new THREE.Vector3(from[0] + (to[0] - from[0]) * 0.8, from[1] + (to[1] - from[1]) * 0.8, top * 1.3), new THREE.Vector3(...to, 34));
        const mat = () => new THREE.MeshBasicMaterial({ color });
        if (review) for (let i = 0; i < 12; i++) { const part = new THREE.CatmullRomCurve3([0, 0.5, 1].map((k) => curve.getPoint((i + k * 0.58) / 12))); arcGroup.add(new THREE.Mesh(new THREE.TubeGeometry(part, 4, 2.6, 6), mat())); }
        else arcGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 2.8, 7), mat()));
        const head = new THREE.Mesh(new THREE.ConeGeometry(9, 22, 10), mat()); head.position.copy(curve.getPoint(1)); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(1).normalize()); arcGroup.add(head);
        if (animate) { const dots = [0, 1, 2].map(() => new THREE.Mesh(new THREE.SphereGeometry(5.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }))); arcGroup.add(...dots); flows.push({ curve, dots }); }
      }
      flow(0); map?.triggerRepaint();
    },
    dispose() { clear(); clearTimeout(timer); for (const g of instanced) g.mesh.geometry.dispose(); for (const t of traffic) t.mesh.geometry.dispose(); halls.dispose(); geometry.forEach((g) => g.geo.dispose()); ground.geometry.dispose(); material.dispose(); sun.shadow.map?.dispose(); renderer?.dispose(); map = null; },
    layer: {
      id: 'city', type: 'custom', renderingMode: '3d',
      onAdd(m, gl) { map = m; renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl as WebGL2RenderingContext, antialias: true }); renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; moving = animate; },
      render(_gl, args) {
        if (!renderer || !map) return;
        const t = performance.now() / 1000; if (moving) { drive(t); flow(t); }
        camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]).multiply(local);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        renderer.resetState(); renderer.render(world, camera); renderer.resetState();
        // Yaklaşık 30 kare/sn; sekme gizliyken tarayıcı zaten durdurur.
        if (moving) { clearTimeout(timer); timer = window.setTimeout(() => map?.triggerRepaint(), 30); }
      },
    },
  };
}
