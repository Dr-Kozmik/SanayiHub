/**
 * Sentetik "kıyı" sahnesi: gerçek harita, uydu görüntüsü veya ASBAŞ yerleşimi değildir.
 * Koordinatlar bilinçli olarak 0°,0° çevresindedir; x doğu, y kuzey (metre).
 */
type Ring = [number, number][];
type Feature = { type: 'Feature'; geometry: { type: 'Polygon'; coordinates: Ring[] }; properties: { kind: string; height?: number; base?: number } };
const M = 1 / 111_319.5;
const poly = (ring: Ring, kind: string, height?: number, base?: number): Feature => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]!].map(([x, y]) => [x * M, y * M])] }, properties: { kind, height, base } });
const rect = (x: number, y: number, w: number, d: number, kind: string, height?: number, base?: number) => poly([[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]], kind, height, base);
const disc = (x: number, y: number, r: number, kind: string, height: number, base = 0) => poly(Array.from({ length: 8 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 4), y + r * Math.sin((i * Math.PI) / 4)] as [number, number]), kind, height, base);
const rand = (seed: number) => { const v = Math.sin(seed * 127.1) * 43758.5453; return v - Math.floor(v); };
const coast = (y: number) => 385 + 45 * Math.sin(y / 190) + (y < -300 ? (y + 300) * 0.35 : 0);

const XS = [-1000, -800, -600, -400, -200, 0, 200];
const YS = [-630, -450, -270, -90, 90, 270, 450, 630];
const FACILITY_CELLS = new Set(['-200,-90', '0,90', '200,-90', '200,90', '-200,90', '0,-270', '200,270', '200,-270']);

export function coastScene() {
  const ground: Feature[] = [];
  const solid: Feature[] = [];
  const shore: Ring = Array.from({ length: 41 }, (_, i) => { const y = -900 + i * 45; return [coast(y), y]; });
  ground.push(poly([...shore, [9000, 900], [9000, -900]], 'sea'));
  ground.push(poly([[coast(900), 899], [9000, 899], [9000, 9000], [coast(900) + 500, 9000]], 'sea'), poly([[coast(-900), -899], [9000, -899], [9000, -9000], [coast(-900) - 500, -9000]], 'sea'));
  ground.push(poly([...shore, ...shore.map(([x, y]) => [x - 16, y] as [number, number]).reverse()], 'beach'));
  for (const x of XS) for (const y of YS) ground.push(rect(x, y, 182, 162, 'lot'));
  for (const y of [-540, -360, -180, 0, 180, 360, 540]) ground.push(rect(-400, y, 1400, 14, 'road'));
  for (const x of [-900, -700, -500, -300, -100, 100, 300]) ground.push(rect(x, 0, 14, 1440, 'road'));
  // Liman: rıhtım, konteynerler, vinçler, dalgakıran
  ground.push(rect(500, 60, 260, 150, 'quay'), rect(760, -60, 300, 16, 'quay'));
  for (let i = 0; i < 24; i++) solid.push(rect(440 + (i % 6) * 22, 20 + Math.floor(i / 6) * 16, 18, 8, i % 3 === 0 ? 'containerA' : i % 3 === 1 ? 'containerB' : 'containerC', 3 + Math.floor(rand(i) * 3) * 3));
  for (const y of [30, 90]) {
    for (const [dx, dy] of [[-9, -7], [9, -7], [-9, 7], [9, 7]] as const) solid.push(rect(600 + dx, y + dy, 2, 2, 'crane', 34));
    solid.push(rect(612, y, 74, 4, 'crane', 37, 34), rect(600, y, 20, 16, 'crane', 36, 33));
  }
  solid.push(disc(902, -60, 5, 'tower', 18), disc(902, -60, 3.5, 'crane', 22, 18), rect(690, 60, 26, 110, 'ship', 7), rect(690, 25, 18, 20, 'tower', 16, 7));

  let seed = 1;
  const roof = (x: number, y: number, w: number, d: number, h: number) => {
    for (let i = 0; i < 3; i++) solid.push(rect(x - w * 0.28 + i * w * 0.28, y, w * 0.06, d * 0.72, 'skylight', h + 0.8, h));
  };
  for (const x of XS) for (const y of YS) {
    if (!FACILITY_CELLS.has(`${x},${y}`)) {
      const split = rand(seed++) > 0.45;
      const parts = split ? [[x - 42, 68], [x + 42, 68]] : [[x, 140]];
      for (const [cx, w] of parts as [number, number][]) {
        const d = 70 + rand(seed++) * 45;
        const h = 7 + rand(seed++) * 9;
        solid.push(rect(cx, y, w, d, 'filler', h));
        if (rand(seed++) > 0.4) roof(cx, y, w, d, h);
      }
    }
    for (let i = 0; i < 4; i++) {
      const tx = x - 84 + i * 56;
      for (const ty of [y - 75, y + 75]) if (rand(seed++) > 0.35) solid.push(disc(tx, ty, 3.6, 'tree', 6 + rand(seed++) * 4, 1));
    }
  }
  return { ground: { type: 'FeatureCollection' as const, features: ground }, solid: { type: 'FeatureCollection' as const, features: solid } };
}
