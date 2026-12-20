import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyze, isOffHours, parseReadings, type Reading } from './analysis.js';
const end = new Date('2026-12-18T00:00:00+03:00');
const series = (hours: number, kwh: (h: number) => number): Reading[] => Array.from({ length: hours }, (_, i) => ({ companyId: 'a', startAt: new Date(end.getTime() - (i + 1) * 3_600_000), minutes: 60, kwh: kwh(i) }));
test('ölçüm yoksa toplam sıfır değil bilinmiyor', () => {
  const r = analyze([], 7, end);
  assert.equal(r.totalKwh, null);
  assert.ok(r.daily.every((d) => d.kwh === null));
});
test('toplam, günlük seri ve kapsam', () => {
  const r = analyze(series(36, () => 2), 2, end);
  assert.equal(r.totalKwh, 72);
  assert.deepEqual(r.daily.map((d) => d.kwh), [24, 48]);
  assert.equal(r.perCompany[0]!.coverage, 0.75);
  assert.equal(r.perCompany[0]!.changePct, null);
});
test('mesai dışı artış ve tepe yük işaretlenir', () => {
  const r = analyze(series(14 * 24, (i) => (i === 30 ? 60 : isOffHours(new Date(end.getTime() - (i + 1) * 3_600_000)) && i < 168 ? 4 : 2)), 7, end);
  assert.deepEqual(r.anomalies.map((a) => a.type), ['off_hours', 'peak']);
});
test('CSV hatalı satırları raporlar', () => {
  const { readings, errors } = parseReadings([{ zaman: '2026-12-01T08:00+03:00', kwh: '12,5' }, { zaman: '2026-12-01T08:00+03:00', kwh: '1' }, { zaman: '01.12.2026', kwh: '1' }, { zaman: '2026-12-01T09:10Z', kwh: '1' }, { zaman: '2026-12-01T10:00Z', kwh: '-1' }], 60);
  assert.equal(readings[0]!.kwh, '12.5');
  assert.equal(readings.length, 1);
  assert.equal(errors.length, 4);
});
