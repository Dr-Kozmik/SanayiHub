import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { startTestApp, type Client } from './testing.js';
import { groupLoads } from './logistics/routing.js';

let t: Awaited<ReturnType<typeof startTestApp>>;
let seller: Client, buyer: Client, third: Client;
let materialId = '';
const create = (fields: object) => seller('POST', '/listings', {
  kind: 'SUPPLY', resourceType: 'SURPLUS', materialId, title: 'Test stok ' + randomUUID(), quantity: '10', unit: 'kg',
  legalClass: 'PRODUCT', unitPriceMinor: 0, publish: true, ...fields,
});
before(async () => {
  t = await startTestApp();
  seller = await t.demo('firma');
  buyer = await t.demo('alici');
  const zoneId = (await buyer('GET', '/auth/me')).body.companyZoneId;
  third = await t.register({ email: randomUUID() + '@example.test', companyName: 'Test işletme', name: 'Dış', password: 'uzun-bir-parola', zoneId });
  materialId = (await seller('GET', '/materials')).body[0].id;
});
after(() => t.app.close());

test('takas şartı ve favoriler, karşı teklif, mesaj okundu ve erişim', async () => {
  assert.equal((await create({ tradeType: 'BARTER' })).status, 409);
  const listing = (await create({ tradeType: 'BARTER', barterTerms: 'Palet' })).body;
  const fav = '/listings/' + listing.id + '/favorite';
  const query = '/listings?saved=true&resourceType=SURPLUS&tradeType=BARTER&search=' + encodeURIComponent(listing.title);
  for (let i = 0; i < 2; i++) assert.equal((await buyer('POST', fav, { saved: true })).status, 200);
  assert.equal((await buyer('GET', query)).body.total, 1);
  assert.equal((await seller('GET', query)).body.total, 0);
  const key = { 'idempotency-key': randomUUID() };
  const terms = { listingId: listing.id, quantity: '4', unitPriceMinor: 0, message: randomUUID() };
  assert.equal((await buyer('POST', '/offers', terms, key)).status, 400);
  const offer = (await buyer('POST', '/offers', { ...terms, barterTerms: '3 palet' }, key)).body;
  assert.equal((await buyer('POST', '/offers', { ...terms, barterTerms: '4 palet' }, key)).status, 409);
  assert.equal((await seller('PATCH', '/listings/' + listing.id, { tradeType: 'FREE', barterTerms: null })).status, 409);
  const url = '/offers/' + offer.id;
  const search = '/threads?search=' + terms.message;
  assert.equal((await seller('GET', search)).body.items[0].unread, 1);
  assert.equal((await third('GET', search)).body.total, 0);
  assert.equal((await third('GET', url + '/messages')).status, 404);
  const messageId = (await seller('GET', url + '/messages')).body.items[0].id;
  const read = { messageIds: [messageId] };
  assert.equal((await third('POST', url + '/read', read)).status, 404);
  assert.equal((await seller('POST', url + '/read', read)).body.count, 1);
  assert.equal((await seller('POST', url + '/read', read)).body.count, 0);
  assert.equal((await seller('GET', search)).body.items[0].unread, 0);
  const counter = { action: 'counter', version: 1, quantity: '6', unitPriceMinor: 0, barterTerms: '5 palet' };
  assert.equal((await seller('POST', url + '/decision', counter)).body.revisions[1].barterTerms, '5 palet');
});

test('bedelsiz devir, zaman, araç kapasitesi ve bir kez iptal', async () => {
  const listingId = (await create({ tradeType: 'FREE' })).body.id;
  const body = { listingId, quantity: '8', unitPriceMinor: 0 };
  const key = { 'idempotency-key': randomUUID() };
  assert.equal((await buyer('POST', '/offers', { ...body, unitPriceMinor: 1 }, key)).status, 400);
  const { id } = (await buyer('POST', '/offers', body, key)).body;
  const agreementId = (await seller('POST', '/offers/' + id + '/decision', { action: 'accept', version: 1 })).body.agreement.id;
  const plan = { agreementId, windowStart: '2099-01-01T12:00:00Z', windowEnd: '2099-01-01T14:00:00Z', vehicleMode: 'OWN', vehicleLabel: 'Test araç', capacityKg: 10 };
  assert.equal((await buyer('POST', '/shipments', { ...plan, capacityKg: 7 })).status, 409);
  assert.equal((await buyer('POST', '/shipments', { ...plan, windowStart: '2020-01-01T12:00:00Z', windowEnd: '2020-01-01T13:00:00Z' })).status, 409);
  const shipment = (await buyer('POST', '/shipments', plan)).body;
  const advance = '/shipments/' + shipment.id + '/advance';
  assert.equal((await buyer('POST', advance, { action: 'confirm' })).status, 200);
  assert.equal((await buyer('POST', advance, { action: 'cancel' })).status, 200);
  assert.equal((await buyer('POST', advance, { action: 'cancel' })).status, 409);
  assert.equal((await seller('GET', '/listings/' + listingId)).body.reservedQuantity, '0');
});

test('ortak araç farklı sınıfları birleştirmez', () => {
  const point = { lat: 37, lon: 30 };
  const load = { kg: 4, start: 1, end: 3, pickup: point, dropoff: point };
  assert.deepEqual(groupLoads([{ ...load, id: '1', compatibility: 'a' }, { ...load, id: '2', compatibility: 'b' }], 10), []);
});

test('sahiplenilmiş firma kendi ilanına teklif alır, gizlenirse anlaşma engellenir', async (ctx) => {
  const companyId = (await third('GET', '/auth/me')).body.companyId;
  const where = { id: companyId };
  ctx.after(async () => {
    await t.db.company.update({ where, data: { origin: 'USER', status: 'PENDING' } });
  });
  await t.db.company.update({ where, data: { origin: 'RESEARCH', status: 'ACTIVE', visibility: 'PUBLIC' } });
  const posted = await third('POST', '/listings', {
    kind: 'SUPPLY', materialId, title: 'Beyan ' + randomUUID(), quantity: '20', unit: 'kg',
    legalClass: 'PRODUCT', unitPriceMinor: 100, publish: true,
  });
  assert.equal(posted.status, 201);
  assert.equal(posted.body.origin, 'USER');
  const result = await buyer('POST', '/offers', { listingId: posted.body.id, quantity: '2', unitPriceMinor: 100 }, { 'idempotency-key': randomUUID() });
  assert.equal(result.status, 201);
  await t.db.company.update({ where, data: { status: 'HIDDEN' } });
  const decision = await third('POST', '/offers/' + result.body.id + '/decision', { action: 'accept', version: 1 });
  assert.ok([403, 409].includes(decision.status));
  assert.equal((await t.db.offer.findUniqueOrThrow({ where: { id: result.body.id } })).status, 'PENDING');
});
