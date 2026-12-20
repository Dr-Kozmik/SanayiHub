// Run from apps/mobile with node --import tsx after the API integration suite.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { actor, http, ref } from '../src/api.ts';
import { answer } from '../src/assistant.ts';
import { firm, listing } from '../src/models.ts';
import { energy, offers, shipments, alerts, impact } from '../src/opsModels.ts';
import { startTestApp } from '../../api/dist/testing.js';

const db = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1'].includes(db.hostname))
  throw Error('Local PostgreSQL only');
const t = await startTestApp();
try {
  const base = (await t.app.getUrl()) + '/api/v1';
  const api = http(base, null, () => {});
  const options = await api('/auth/options', z.object({ zones: ref.array() }));
  const zoneId = options.zones.find((z) =>
    z.name.includes('Antalya Organize'),
  )?.id;
  assert.ok(zoneId);
  const credentials = {
    email: randomUUID() + '@example.test',
    password: randomUUID(),
  };
  await api('/auth/register', z.object({ ok: z.literal(true) }), {
    ...credentials,
    zoneId,
    name: 'Mobil',
    companyName: 'Contract ' + randomUUID(),
  });
  const { token } = await api(
    '/auth/mobile/login',
    z.object({ token: z.string().min(1), expiresAt: z.iso.datetime() }),
    credentials,
  );
  let expired = false;
  const client = http(base, token, () => {
    expired = true;
  });
  const me = await client('/auth/me', actor);
  assert.equal(me.companyZoneId, zoneId);
  const [firms, listings] = await Promise.all([
    client(
      '/companies?zoneId=' + zoneId,
      z.object({ items: firm.array(), total: z.number() }),
    ),
    client(
      '/listings?zoneId=' + zoneId,
      z.object({ items: listing.array(), total: z.number() }),
    ),
    client('/offers', offers),
    client('/shipments', shipments),
    client('/notifications', alerts),
    client('/energy/summary?zoneId=' + zoneId, energy),
    client('/impact', impact),
  ]);
  assert.ok(firms.items.length && listings.items.length);
  await client('/companies/' + firms.items[0].id, firm);
  await client('/listings/' + listings.items[0].id, listing);
  const first = await client('/assistant/query', answer, {
    zoneId,
    text: 'Firmaları göster',
  });
  assert.ok(first.conversationId);
  const second = await client('/assistant/query', answer, {
    zoneId,
    conversationId: first.conversationId,
    text: 'İkinciyi göster',
  });
  assert.equal(second.conversationId, first.conversationId);
  await client('/auth/logout', z.object({ ok: z.literal(true) }), {});
  await assert.rejects(client('/auth/me', actor));
  assert.equal(expired, true);
  console.log('Mobile DTO, Bearer session, SİM and revocation passed');
} finally {
  await t.app.close();
}
