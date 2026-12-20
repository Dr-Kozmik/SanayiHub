import assert from 'node:assert/strict';
import test from 'node:test';
import { draft, listing } from './models';
import { fixture } from './demo';
import { z } from 'zod';
const input = {
  materialId: 'al',
  kind: 'NEED',
  title: 'Metal',
  quantity: '1,125',
  unit: 'kg',
  publish: false,
};
test('strict draft, no publish or extra fields', () => {
  for (const patch of [
    { quantity: '0' },
    { quantity: '1.2345' },
    { publish: true },
    { companyId: 'x' },
    { unit: 'lb' },
  ])
    assert.equal(draft.safeParse({ ...input, ...patch }).success, false);
  assert.equal(draft.parse(input).quantity, '1.125');
});
test('draft stays private to fixture session', async () => {
  const api = fixture(),
    page = z.object({ items: listing.array() });
  const row = await api('/listings', listing, input);
  assert.equal(row.status, 'DRAFT');
  assert.equal((await api('/listings?mine=true', page)).items.length, 2);
  assert.equal((await fixture()('/listings?mine=true', page)).items.length, 1);
});
