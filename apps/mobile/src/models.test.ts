import assert from 'node:assert/strict';
import test from 'node:test';
import { draft, listing } from './models';
import { fixture } from './demo';
import { z } from 'zod';
import { thread, alerts, message, impact, energy } from './opsModels';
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
test('demo messages, read receipts and missing measurements', async () => {
  const api = fixture();
  await api('/offers/offer/messages', message, { body: 'Test' });
  assert.equal((await api('/offers/offer', thread)).messages.length, 2);
  await api('/notifications/read', z.object({ ok: z.boolean() }), {});
  assert.equal((await api('/notifications', alerts)).unread, 0);
  assert.equal((await fixture()('/notifications', alerts)).unread, 1);
  assert.equal((await api('/impact', impact)).avoidedKgCo2e, null);
  assert.equal(
    (await api('/energy/summary?days=7', energy)).daily[0]?.kwh,
    null,
  );
});
