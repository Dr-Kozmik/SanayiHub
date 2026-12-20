import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupLoads, orderStops, quoteMinor, type Load } from './routing.js';
const p = (x: number) => ({ lat: 0, lon: x / 111_319.5 });
const load = (id: string, kg: number, start: number, end: number, from = 0, to = 500): Load => ({ id, kg, start, end, pickup: p(from), dropoff: p(to) });
test('kapasite ve zaman penceresi aşılmadan gruplanır', () => {
  const r = groupLoads([load('a', 600, 0, 10), load('b', 300, 5, 12), load('c', 200, 6, 9), load('d', 100, 20, 30), load('e', 5000, 5, 9)], 1000);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0]!.loadIds, ['a', 'b']);
  assert.deepEqual([r[0]!.windowStart, r[0]!.windowEnd, r[0]!.totalKg], [5, 10, 900]);
});
test('teslimat kendi alımından önce gelmez', () => {
  const { stops, distanceM } = orderStops([load('a', 1, 0, 1, 0, 400), load('b', 1, 0, 1, 100, 300)]);
  assert.deepEqual(stops.map((s) => `${s.loadId}:${s.type}`), ['a:pickup', 'b:pickup', 'b:dropoff', 'a:dropoff']);
  assert.ok(Math.abs(distanceM - 400) <= 1);
});
test('ücret kuruş cinsinden tam sayıdır', () => assert.equal(quoteMinor({ baseFeeMinor: 1000, perKmMinor: 333 }, 1500), 1500));
