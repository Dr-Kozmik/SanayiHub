import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluate, type NeedSide, type SupplySide } from './engine.js';

const from = new Date('2026-12-01');
const until = new Date('2027-01-31');
const supply: SupplySide = { companyId: 'a', zoneId: 'z', materialId: 'al', materialName: 'Alüminyum', grade: '6061-T6', quantity: 500, unit: 'kg', availableFrom: from, availableUntil: until, legalClass: 'BY_PRODUCT' };
const need: NeedSide = { companyId: 'b', zoneId: 'z', materialId: 'al', materialName: 'Alüminyum', acceptedGrades: ['6061 T6'], quantity: 0.5, unit: 't', availableFrom: from, availableUntil: until };
const ctx = { ruleNote: null, distanceM: 200 };
const statusOf = (r: ReturnType<typeof evaluate>, code: string) => r.checks.find((c) => c.code === code)?.status;

test('tam uyum, birim dönüşümüyle uygundur ve tekrarlanabilir', () => {
  const r = evaluate(supply, need, ctx);
  assert.equal(r.status, 'ELIGIBLE');
  assert.equal(r.score, 99);
  assert.deepEqual(evaluate(supply, need, ctx), r);
});
test('uyumsuz kalite reddedilir ve gerekçesi yazılır', () => {
  const r = evaluate(supply, { ...need, acceptedGrades: ['7075-T6'] }, ctx);
  assert.equal(r.status, 'REJECTED');
  assert.equal(r.score, 0);
  assert.match(r.checks.find((c) => c.code === 'grade')!.detail, /7075-T6/);
});
test('bilinmeyen bilgi geçer sayılmaz, inceleme gerektirir', () => {
  for (const [code, s, n] of [
    ['grade', { ...supply, grade: null }, need], ['grade', supply, { ...need, acceptedGrades: [] }],
    ['legal', { ...supply, legalClass: 'UNKNOWN' }, need], ['legal', { ...supply, legalClass: 'WASTE' }, need],
    ['time', supply, { ...need, availableUntil: null }], ['zone', supply, { ...need, zoneId: 'y' }],
  ] as [string, SupplySide, NeedSide][]) {
    const r = evaluate(s, n, ctx);
    assert.equal(statusOf(r, code), 'review', code);
    assert.equal(r.status, 'NEEDS_REVIEW', code);
  }
});
test('farklı malzeme yalnız tanımlı kuralla incelemeye alınır', () => {
  const other = { ...need, materialId: 'talas', materialName: 'Talaş' };
  assert.equal(evaluate(supply, other, ctx).status, 'REJECTED');
  assert.equal(evaluate(supply, other, { ...ctx, ruleNote: 'Analiz gerekir' }).status, 'NEEDS_REVIEW');
});
test('dönüştürülemeyen birim ve kesişmeyen tarih reddedilir; kısmi miktar incelenir', () => {
  assert.equal(evaluate(supply, { ...need, unit: 'adet' }, ctx).status, 'REJECTED');
  assert.equal(evaluate(supply, { ...need, availableFrom: new Date('2027-03-01'), availableUntil: new Date('2027-04-01') }, ctx).status, 'REJECTED');
  assert.equal(statusOf(evaluate({ ...supply, quantity: 100 }, need, ctx), 'quantity'), 'review');
});
test('aynı firma kendisiyle eşleşmez', () => assert.equal(evaluate(supply, { ...need, companyId: 'a' }, ctx).status, 'REJECTED'));
