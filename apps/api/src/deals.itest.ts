/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { GeminiService } from './assistant/gemini.js';
import { startTestApp, type Client } from './testing.js';

let t: Awaited<ReturnType<typeof startTestApp>>;
let seller: Client, buyer: Client, manager: Client, outsider: Client;
let zoneId = '', alId = '';
const listingFor = async (quantity: string, extra = {}) => {
  const r = await seller('POST', '/listings', { materialId: alId, kind: 'SUPPLY', title: `Levha ${randomUUID().slice(0, 4)}`, quantity, unit: 'kg', grade: '6061-T6', legalClass: 'BY_PRODUCT', publish: true, ...extra });
  assert.equal(r.status, 201);
  return r.body.id as string;
};
const offer = (c: Client, listingId: string, quantity: string, key: string = randomUUID()) => c('POST', '/offers', { listingId, quantity, unitPriceMinor: 9000 }, { 'idempotency-key': key });
before(async () => {
  t = await startTestApp();
  [seller, buyer, manager] = [await t.demo('firma'), await t.demo('alici'), await t.demo('bolge')];
  zoneId = (await seller('GET', '/auth/me')).body.companyZoneId;
  alId = (await seller('GET', `/materials?search=${encodeURIComponent('Alüminyum levha')}`)).body[0].id;
  outsider = await t.register({ name: 'Dış', email: `d-${randomUUID()}@example.test`, password: 'uzun-bir-parola', companyName: 'Dış Firma', zoneId });
});
after(() => t.app.close());

test('teklif → karşı teklif → kabul → sevkiyat → teslim → etki', async () => {
  const listingId = await listingFor('500');
  const key = randomUUID();
  const first = await offer(buyer, listingId, '400', key);
  assert.equal(first.status, 201);
  assert.equal((await offer(buyer, listingId, '400', key)).body.id, first.body.id, 'tekrar aynı teklifi döndürür');
  assert.equal((await offer(buyer, listingId, '300', key)).status, 409);
  const { id } = first.body;
  assert.equal((await outsider('GET', `/offers/${id}`)).status, 404);
  assert.equal((await buyer('POST', `/offers/${id}/decision`, { action: 'accept', version: 1 })).status, 409, 'sıra satıcıda');
  assert.equal((await seller('POST', `/offers/${id}/decision`, { action: 'counter', version: 1, quantity: '450', unitPriceMinor: 9500 })).status, 200);
  assert.equal((await buyer('POST', `/offers/${id}/decision`, { action: 'accept', version: 1 })).status, 409, 'eski sürüm');
  const accepted = await buyer('POST', `/offers/${id}/decision`, { action: 'accept', version: 2 });
  assert.equal(accepted.body.status, 'ACCEPTED');
  assert.equal(accepted.body.revisions.length, 2);
  assert.equal((await seller('GET', `/listings/${listingId}`)).body.reservedQuantity, '450');
  assert.equal((await seller('POST', `/offers/${id}/messages`, { body: 'Merhaba' })).status, 201);
  assert.equal((await outsider('POST', `/offers/${id}/messages`, { body: 'x' })).status, 404);

  const agreementId = accepted.body.agreement.id;
  const window = { windowStart: '2027-01-05T09:00:00+03:00', windowEnd: '2027-01-05T17:00:00+03:00' };
  assert.equal((await outsider('POST', '/shipments', { agreementId, ...window })).status, 404);
  const shipment = (await buyer('POST', '/shipments', { agreementId, ...window })).body;
  assert.equal((await buyer('POST', '/shipments', { agreementId, ...window })).status, 409);
  const quotes = (await buyer('GET', `/shipments/${shipment.id}/quotes`)).body;
  assert.equal(quotes.distanceType, 'straight_line');
  const step = (c: Client, body: object) => c('POST', `/shipments/${shipment.id}/advance`, body);
  assert.equal((await step(seller, { action: 'pickup', proof: 'x' })).status, 409, 'onaysız alım yok');
  assert.equal((await step(buyer, { action: 'confirm', carrierId: quotes.items[0].carrierId })).status, 200);
  assert.equal((await step(buyer, { action: 'pickup', proof: 'x' })).status, 409, 'alımı gönderici onaylar');
  assert.equal((await step(seller, { action: 'pickup' })).status, 400, 'kanıt gerekli');
  assert.equal((await step(seller, { action: 'pickup', proof: 'İrsaliye D-1' })).status, 200);
  const done = await step(buyer, { action: 'deliver', proof: 'Teslim alan: depo' });
  assert.equal(done.body.status, 'DELIVERED');
  assert.equal(done.body.agreement.impact.avoidedKgCo2e, '2250');
  assert.equal((await outsider('GET', '/impact')).body.items.length, 0);
});
test('eşzamanlı kabuller ilan miktarını aşamaz', async () => {
  const listingId = await listingFor('100');
  const ids = await Promise.all([offer(buyer, listingId, '80'), offer(buyer, listingId, '80')]).then((r) => r.map((x) => x.body.id));
  const results = await Promise.all(ids.map((id) => seller('POST', `/offers/${id}/decision`, { action: 'accept', version: 1 })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await seller('GET', `/listings/${listingId}`)).body.reservedQuantity, '80');
});
test('yasal sınıfı belirsiz malzeme sevk edilemez', async () => {
  const id = (await offer(buyer, await listingFor('50', { legalClass: 'WASTE' }), '50')).body.id;
  const agreementId = (await seller('POST', `/offers/${id}/decision`, { action: 'accept', version: 1 })).body.agreement.id;
  const r = await buyer('POST', '/shipments', { agreementId, windowStart: '2027-01-05T09:00:00Z', windowEnd: '2027-01-05T12:00:00Z' });
  assert.equal(r.status, 409);
});
test('asistan: malzeme, enerji, firma ve bilinmeyen istek', async () => {
  const ask = async (text: string, c = seller) => (await c('POST', '/assistant/query', { zoneId, text })).body;
  const r = await ask('500 kg alüminyum için uygun alıcıları göster');
  const status = (name: string) => r.candidates.find((c: any) => c.companyName === name)?.status;
  assert.deepEqual([r.intent, r.provider], ['resource_match', 'rules']);
  assert.deepEqual(['Aksen Alüminyum İşleme', 'Lina Cephe Sistemleri', 'Mikronel Hassas Parça', 'Torosel Döküm'].map(status), ['ELIGIBLE', 'ELIGIBLE', 'REJECTED', 'NEEDS_REVIEW']);
  assert.equal(r.authorizedEntityIds.length, 3);
  const palet = await ask('100 adet ahşap palet tedarikçisi bul');
  assert.equal(palet.candidates[0].companyName, 'Rota Depolama');
  assert.equal(palet.draft.kind, 'NEED');
  const e = await ask('Bölgedeki enerji tüketimini analiz et');
  assert.equal(e.energy.measuredCount, 6);
  assert.deepEqual(e.energy.anomalies.map((a: any) => a.name).sort(), ['Aksen Alüminyum İşleme', 'Torosel Döküm']);
  assert.equal((await ask('metal sektöründeki firmalar')).total, 3);
  assert.equal((await ask('bana şiir yaz')).intent, 'unsupported');
});
test('enerji içe aktarma: dry-run yazmaz, tekrar çoğaltmaz, başkası göremez', async () => {
  const csv = 'zaman,kwh\n2026-12-01T08:00+03:00,10\n2026-12-01T09:00+03:00,11';
  const body = { csv, minutes: 60, source: 'Test sayacı' };
  const dry = (await outsider('POST', '/energy/import', body)).body;
  assert.deepEqual([dry.new, dry.written], [2, 0]);
  assert.equal((await outsider('POST', '/energy/import', { ...body, dryRun: false })).body.written, 2);
  assert.equal((await outsider('POST', '/energy/import', { ...body, dryRun: false })).body.written, 0);
  assert.equal((await outsider('POST', '/energy/import', { ...body, csv: `${csv}\nbozuk,1`, dryRun: false })).status, 409);
  const { companyId } = (await outsider('GET', '/auth/me')).body;
  await t.db.company.update({ where: { id: companyId }, data: { status: 'ACTIVE' } });
  for (const c of [seller, manager]) assert.equal((await c('GET', `/energy/summary?zoneId=${zoneId}`)).body.perCompany.some((x: any) => x.companyId === companyId), false);
  assert.equal((await manager('GET', `/energy/summary?zoneId=${zoneId}`)).body.aggregate.suppressed, true);
});
test('yönetim yalnız bölge yöneticisine açık; onay görünürlüğü değiştirir', async () => {
  assert.equal((await seller('GET', `/admin/overview?zoneId=${zoneId}`)).status, 403);
  const overview=await manager('GET', `/admin/overview?zoneId=${zoneId}`);
  assert.equal(overview.status,200);
  assert.equal(overview.body.ai.attempts,null);
  assert.ok(overview.body.withLocation<=overview.body.research.total);
  const { companyId } = (await outsider('GET', '/auth/me')).body;
  assert.equal((await outsider('PATCH', `/admin/companies/${companyId}`, { status: 'ACTIVE' })).status, 403);
  assert.equal((await manager('PATCH', `/admin/companies/${companyId}`, { status: 'HIDDEN' })).status, 200);
  assert.equal((await seller('GET', `/companies/${companyId}`)).status, 404);
});
test('Gemini: kapalıyken çağrı yok; sahte sağlayıcıyla doğrulama, önbellek ve kota', async () => {
  const gemini = t.app.get(GeminiService);
  let calls = 0;
  let output: unknown = { intent: 'energy_analysis', direction: null, quantity: null, unit: null, materialText: null, days: 3 };
  gemini.generate = async () => { calls++; return { candidates: [{ content: { parts: [{ text: JSON.stringify(output) }] } }] }; };
  const userId = randomUUID();
  assert.equal(await gemini.classify('belirsiz', userId), null);
  assert.equal(calls, 0);
  Object.assign(process.env, { GEMINI_ENABLED: 'true', GEMINI_API_KEY: 'sahte', GEMINI_MODEL: 'sahte', GEMINI_DAILY_CALL_LIMIT: '1000', GEMINI_USER_DAILY_LIMIT: '5' });
  try {
    assert.equal((await gemini.classify('belirsiz', userId))?.days, 3);
    await gemini.classify('belirsiz', userId);
    assert.equal(calls, 1, 'önbellek');
    output = { intent: 'drop_table' };
    assert.equal(await gemini.classify('geçersiz', userId), null);
    for (let i = 0; i < 6; i++) await gemini.classify(`soru ${i}`, userId);
    assert.equal(calls, 5, 'kullanıcı başına günlük sınır');
  } finally { process.env.GEMINI_ENABLED = 'false'; }
});
