import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { startTestApp, type Client } from './testing.js';

let t: Awaited<ReturnType<typeof startTestApp>>;
let seller: Client, buyer: Client, manager: Client, outsider: Client;
let zoneId = '', alId = '';
before(async () => {
  t = await startTestApp();
  [seller, buyer, manager] = [await t.demo('firma'), await t.demo('alici'), await t.demo('bolge')];
  zoneId = (await seller('GET', '/auth/me')).body.companyZoneId;
  alId = (await seller('GET', `/materials?search=${encodeURIComponent('Alüminyum levha')}`)).body[0].id;
  outsider = await t.register({ name: 'Yeni', email: `u-${randomUUID()}@example.test`, password: 'uzun-bir-parola', companyName: 'Yeni Firma', zoneId });
});
after(() => t.app.close());

test('oturumsuz ve yabancı kaynaklı istekler reddedilir', async () => {
  assert.equal((await t.anonymous('GET', '/companies')).status, 401);
  assert.equal((await seller('POST', '/listings', {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await t.anonymous('POST', '/auth/login', { email: 'firma@demo.simbiyoz.local', password: 'x' })).status, 401);
});
test('harita yalnız koordinatlı tesisleri ve görünür bağlantıları döndürür', async () => {
  const { body } = await seller('GET', `/zones/${zoneId}/map`);
  assert.equal(body.facilities.features.length, 8);
  assert.ok(body.connections.features.length >= 2);
  assert.equal(body.companies.length, (await seller('GET', `/companies?zoneId=${zoneId}`)).body.total, 'haritadaki liste bütün görünür firmaları içerir');
  assert.ok(body.companies.every((c: any) => c.location === 'demo')); // eslint-disable-line @typescript-eslint/no-explicit-any
  assert.ok(body.facilities.features.every((f: any) => f.properties.origin === 'DEMO')); // eslint-disable-line @typescript-eslint/no-explicit-any
});
test('onaysız firma görünmez ve yayın yapamaz, taslak kaydedebilir', async () => {
  const draft = { materialId: alId, kind: 'NEED', title: 'Levha', quantity: '10', unit: 'kg' };
  assert.equal((await outsider('POST', '/listings', { ...draft, publish: true })).status, 409);
  const created = await outsider('POST', '/listings', draft);
  assert.equal(created.status, 201);
  assert.equal((await seller('GET', `/listings/${created.body.id}`)).status, 404);
  const { companyId } = (await outsider('GET', '/auth/me')).body;
  assert.equal((await seller('GET', `/companies/${companyId}`)).status, 404);
  assert.equal((await manager('GET', `/companies/${companyId}`)).status, 200);
});
test('girdi doğrulaması ve toplu atama koruması', async () => {
  const ok = { materialId: alId, kind: 'NEED', title: 'Levha', quantity: '10', unit: 'kg' };
  for (const bad of [{ ...ok, quantity: '-1' }, { ...ok, unit: 'ton' }, { ...ok, companyId: randomUUID() }, { ...ok, origin: 'RESEARCH' }, { ...ok, availableFrom: '2027-02-01', availableUntil: '2027-01-01' }])
    assert.equal((await buyer('POST', '/listings', bad)).status, 400);
  assert.equal((await seller('GET', '/companies?pageSize=1000')).status, 400);
});
test('ilan yayınlanınca eşleşme komşuluğu hesaplanır, kapanınca silinir; başkası düzenleyemez', async () => {
  const created = await buyer('POST', '/listings', { materialId: alId, kind: 'NEED', title: 'Test ihtiyacı', quantity: '100', unit: 'kg', acceptedGrades: ['6061-T6'], availableFrom: '2026-12-10', availableUntil: '2027-01-10', publish: true });
  const { id } = created.body;
  const matches = (await buyer('GET', `/matches?listingId=${id}`)).body;
  assert.equal(matches[0].status, 'ELIGIBLE');
  assert.equal((await seller('PATCH', `/listings/${id}`, { title: 'x' })).status, 404);
  assert.equal((await outsider('POST', `/matches/${matches[0].id}/feedback`, { useful: true })).status, 403);
  assert.equal((await buyer('POST', `/matches/${matches[0].id}/feedback`, { useful: false, reason: 'Kaplama uygun değil' })).status, 200);
  assert.equal((await buyer('PATCH', `/listings/${id}`, { status: 'CLOSED' })).status, 200);
  assert.equal((await buyer('GET', `/matches?listingId=${id}`)).body.length, 0);
  assert.equal(await t.db.match.count({where:{needId:id}}),0);
});
test('özel akış yalnız sahibine görünür; firma yalnız kendi profilini düzenler', async () => {
  const me = (await seller('GET', '/auth/me')).body;
  const flow = await seller('POST', '/flows', { materialId: alId, direction: 'INPUT', flowType: 'ANA_HAMMADDE', quantity: '12', unit: 't', period: 'AY' });
  assert.equal(flow.status, 201);
  const has = async (c: Client) => (await c('GET', `/companies/${me.companyId}`)).body.flows.some((f: { id: string }) => f.id === flow.body.id);
  assert.equal(await has(seller), true);
  assert.equal(await has(buyer), false);
  assert.equal((await buyer('DELETE', `/flows/${flow.body.id}`)).status, 404);
  assert.equal((await seller('DELETE', `/flows/${flow.body.id}`)).status, 200);
  assert.equal((await buyer('PATCH', `/companies/${me.companyId}`, { name: 'x' })).status, 403);
});
