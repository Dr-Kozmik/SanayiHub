import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { startTestApp } from './testing.js';

let t: Awaited<ReturnType<typeof startTestApp>>;
const original = { node: process.env.NODE_ENV, public: process.env.PUBLIC_DEMO_ENABLED };
before(async () => { t = await startTestApp(); });
after(async () => {
  await t.app.close();
  if (original.node === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = original.node;
  if (original.public === undefined) delete process.env.PUBLIC_DEMO_ENABLED; else process.env.PUBLIC_DEMO_ENABLED = original.public;
});

test('production one-click accounts are isolated, cannot become real administrators, and revoke when disabled', async () => {
  process.env.NODE_ENV = 'production';
  process.env.PUBLIC_DEMO_ENABLED = 'true';
  const zone = await t.db.industrialZone.upsert({ where: { slug: 'sanayihub-demo' }, create: { slug: 'sanayihub-demo', name: 'Public demo' }, update: {} });
  const realZone = await t.db.industrialZone.create({ data: { slug: randomUUID(), name: 'Real company zone' } });
  const sandbox = await t.db.company.create({ data: { zoneId: zone.id, name: 'Synthetic', origin: 'DEMO', status: 'ACTIVE' } });
  const real = await t.db.company.create({ data: { zoneId: realZone.id, name: 'Real', origin: 'USER', status: 'ACTIVE' } });
  const account = async (manager: boolean, platform = false, outside = false) => {
    const key = 'public-' + randomUUID();
    const user = await t.db.user.create({ data: { email: key + '@demo.simbiyoz.local', name: key, passwordHash: 'unusable', isDemo: true, isPlatformAdmin: platform,
      memberships: { create: manager ? { role: 'ZONE_MANAGER', zoneId: outside ? realZone.id : zone.id } : { role: 'COMPANY_ADMIN', companyId: outside ? real.id : sandbox.id } },
    } });
    return { key, user };
  };
  const firm = await account(false), manager = await account(true), buyer = await account(false);
  const privileged = await account(true, true), outside = await account(true, false, true);
  const options = (await t.anonymous('GET', '/auth/options')).body.demoUsers as { email: string }[];
  for (const a of [firm, manager, buyer]) assert.ok(options.some(u => u.email === a.user.email));
  for (const a of [privileged, outside]) {
    assert.ok(!options.some(u => u.email === a.user.email));
    assert.equal((await t.anonymous('POST', '/auth/demo', { email: a.user.email })).status, 404);
  }
  const response = await fetch(`${await t.app.getUrl()}/api/v1/auth/demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: firm.user.email }) });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie') ?? '', /HttpOnly.*Secure.*SameSite=Lax/i);
  const client = await t.demo(firm.key), admin = await t.demo(manager.key);
  assert.equal((await client('GET', '/auth/me')).body.publicDemo, true);
  const companies = (await client('GET', '/companies')).body.items;
  assert.ok(companies.some((c: { id: string }) => c.id === sandbox.id));
  assert.ok(!companies.some((c: { id: string }) => c.id === real.id));
  assert.equal((await client('GET', '/companies/' + real.id)).status, 404);
  assert.equal((await admin('GET', '/admin/overview?zoneId=' + zone.id)).status, 200);
  assert.equal((await admin('GET', '/admin/overview?zoneId=' + realZone.id)).status, 403);
  assert.equal((await admin('PATCH', '/admin/companies/' + real.id, { status: 'HIDDEN' })).status, 403);
  assert.equal((await t.db.company.findUniqueOrThrow({ where: { id: real.id } })).status, 'ACTIVE');
  assert.equal((await client('POST', '/account/verify/request')).status, 403);
  assert.equal((await client('POST', '/team/invites', {})).status, 403);
  const material = await t.db.material.findFirstOrThrow();
  const listing = await t.db.listing.create({ data: { companyId: real.id, materialId: material.id, title: 'Real listing', kind: 'SUPPLY', quantity: '10', unit: 'kg', origin: 'USER', status: 'ACTIVE' } });
  assert.equal((await client('POST', '/offers', { listingId: listing.id, quantity: '1', unitPriceMinor: 10 }, { 'Idempotency-Key': randomUUID() })).status, 404);
  process.env.PUBLIC_DEMO_ENABLED = 'false';
  assert.equal((await t.anonymous('POST', '/auth/demo', { email: firm.user.email })).status, 404);
  assert.equal((await client('GET', '/auth/me')).status, 401);
});
