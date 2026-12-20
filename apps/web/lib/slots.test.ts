import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assignSlots } from './slots.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
type B = { id: string; k: string; s?: 1; r: [number, number][] }[];
const raw = JSON.parse(read('../public/lowpoly/aosb.json')) as { buildings: B; fill: B; roads: { l: [number, number][] }[] };
const scene = { buildings: [...raw.buildings, ...raw.fill], roads: raw.roads };
const mapped = (JSON.parse(read('../../../data/normalized/aosb_tesis_konumlari.json')) as { facilities: { osmWayId: number }[] }).facilities.map((f) => `osm-way-${f.osmWayId}`);
const records = [...new Set(read('../../../data/antalya_osb_firmalar_zenginlestirilmis.csv').match(/AOSB-\d{3}/g))];

test('konumsuz bütün firmalar farklı ve uygun bir binaya yerleşir', () => {
  const rest = records.slice(mapped.length); const slots = assignSlots(rest, scene.buildings, new Set(mapped));
  assert.equal(records.length, 454); assert.equal(slots.size, rest.length); assert.equal(new Set(slots.values()).size, rest.length);
  const ok = new Set(scene.buildings.filter((b) => b.s).map((b) => b.id)); for (const way of slots.values()) { assert.ok(ok.has(way)); assert.ok(!mapped.includes(way)); }
});
test('gerçek binalar dolmadan uydurma bina kullanılmaz', () => { const used = new Set(assignSlots(records, scene.buildings, new Set(mapped)).values()); assert.ok(raw.buildings.filter((b) => b.s && !mapped.includes(b.id)).every((b) => used.has(b.id))); });
test('sıra değişse de aynı firma aynı yerde kalır', () => {
  const a = assignSlots(records, scene.buildings, new Set(mapped)); const b = assignSlots([...records].reverse(), [...scene.buildings].reverse(), new Set(mapped)); assert.deepEqual([...a].sort(), [...b].sort());
});
test('yer yetmezse firma uydurma binaya konmaz', () => { assert.equal(assignSlots(['A', 'B', 'C'], [{ id: '1', s: 1 }, { id: '2' }], new Set()).size, 1); });
test('uygun binalar hiçbir yol eksenini kesmez', () => {
  const cross = (p: number[], q: number[], r: number[]) => (q[0]! - p[0]!) * (r[1]! - p[1]!) - (q[1]! - p[1]!) * (r[0]! - p[0]!);
  const segments = scene.roads.flatMap((r) => r.l.slice(1).map((b, i) => [r.l[i]!, b] as const));
  for (const b of scene.buildings) if (b.s) { const [xs, ys] = [b.r.map((p) => p[0]), b.r.map((p) => p[1])]; const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (const [p, q] of segments) { if (Math.max(p[0], q[0]) < x0 || Math.min(p[0], q[0]) > x1 || Math.max(p[1], q[1]) < y0 || Math.min(p[1], q[1]) > y1) continue;
      b.r.forEach((c, i) => { const d = b.r[(i + 1) % b.r.length]!; assert.ok(!(cross(p, q, c) * cross(p, q, d) < 0 && cross(c, d, p) * cross(c, d, q) < 0), b.id); }); } }
});
