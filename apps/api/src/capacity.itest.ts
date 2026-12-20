import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { startTestApp, type Client } from './testing.js';
let t: Awaited<ReturnType<typeof startTestApp>>;
let owner: Client, guest: Client, manager: Client;
let zoneId = '';
before(async () => { t = await startTestApp(); [owner, guest, manager] = [await t.demo('alici'), await t.demo('firma'), await t.demo('bolge')]; zoneId = (await owner('GET', '/auth/me')).body.companyZoneId; });
after(() => t.app.close());

test('kapasite talebi: aralık, yetki, gizlilik ve eşzamanlı onayda çakışma engeli', async () => {
  const window = { opensAt: '2027-01-01T00:00:00Z', closesAt: '2027-02-01T00:00:00Z' };
  const { id } = (await owner('POST', '/capacity', { kind: 'CNC', title: `Tezgâh ${randomUUID()}`, hourlyPriceMinor: 1000, ...window })).body;
  const ask = (c: Client, startAt: string, hours = 2) => c('POST', `/capacity/${id}/reservations`, { startAt, hours, note: 'gizli iş' });
  assert.equal((await ask(owner, '2027-01-05T08:00:00Z')).status, 400);
  assert.equal((await ask(guest, '2027-01-31T23:00:00Z')).status, 400);
  const first = await ask(guest, '2027-01-05T08:00:00Z');
  assert.equal(first.status, 201);
  assert.equal((await ask(guest, '2027-01-05T09:00:00Z')).status, 409);
  const other = await t.db.company.findFirstOrThrow({ where: { externalId: 'demo-dokum' } });
  const second = await t.db.capacityReservation.create({ data: { capacityId: id, companyId: other.id, startAt: new Date('2027-01-05T09:00:00Z'), endAt: new Date('2027-01-05T10:00:00Z') } });
  const decide = (c: Client, rid: string, action: string) => c('POST', `/capacity/reservations/${rid}/decision`, { action });
  assert.equal((await decide(guest, first.body.id, 'approve')).status, 404);
  const results = await Promise.all([decide(owner, first.body.id, 'approve'), decide(owner, second.id, 'approve')]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const seen = (await manager('GET', `/capacity?zoneId=${zoneId}`)).body.find((c: { id: string }) => c.id === id).reservations;
  assert.deepEqual([seen.length, seen[0].company, seen[0].note], [1, null, null]);
  assert.equal((await owner('PATCH', `/capacity/${id}/close`)).status, 200);
});
