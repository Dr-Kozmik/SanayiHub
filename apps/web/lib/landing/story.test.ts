import assert from 'node:assert/strict';
import { test } from 'node:test';
import { along, lengthOf, STORY, viewAt, weightsAt, within } from './story.ts';

test('kamera her sahne ortasında anahtar kareye oturur ve sıçramaz', () => {
  STORY.forEach((v, i) => { const s = viewAt(i); assert.ok(Math.abs(s.dist - v.dist) < 1e-6 && Math.abs(s.x - v.x) < 1e-6 && Math.abs(s.az - v.az) < 1e-6, `sahne ${i}`); });
  let last = viewAt(0); for (let p = 0.01; p <= 5; p += 0.01) { const v = viewAt(p); assert.ok(Math.abs(v.dist / last.dist - 1) < 0.1, `uzaklık ${p}`); assert.ok(Math.abs(v.az - last.az) < 8, `açı ${p}`); last = v; }
});
test('sahne ortasında yalnız o sahnenin katmanı açıktır', () => {
  const keys = ['idle', 'links', 'move', 'energy', 'all'] as const;
  assert.deepEqual(keys.map((k) => weightsAt(0)[k]), [0, 0, 0, 0, 0]);
  keys.forEach((k, i) => keys.forEach((o) => assert.equal(weightsAt(i + 1)[o], k === o ? 1 : 0, `${i + 1} ${o}`)));
});
test('yol ve çokgen işlevleri', () => {
  const line: [number, number][] = [[0, 0], [10, 0], [10, 10]];
  assert.equal(lengthOf(line), 20); assert.deepEqual(along(line, 15), { x: 10, y: 5, angle: Math.PI / 2 }); assert.equal(along(line, 99).y, 10);
  assert.ok(within([1, 1], [[0, 0], [2, 0], [2, 2], [0, 2]])); assert.ok(!within([3, 1], [[0, 0], [2, 0], [2, 2], [0, 2]]));
});
