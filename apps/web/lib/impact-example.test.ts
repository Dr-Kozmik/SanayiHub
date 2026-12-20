import assert from 'node:assert/strict';
import test from 'node:test';
import { impactExample } from './impact-example.ts';

test('Örnek etki hesabında katsayısız teslimat yalnızca kütleye eklenir', () => {
  assert.equal(impactExample.items.length, 4);
  assert.equal(impactExample.deliveredKg, 1080);
  assert.equal(impactExample.avoidedKgCo2e, 2180);
  assert.equal(impactExample.withoutFactor, 1);
  assert.equal(impactExample.items.find((row) => row.factor === null)?.avoidedKgCo2e, null);
});
