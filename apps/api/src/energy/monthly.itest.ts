import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { startTestApp } from '../testing.js';
test('private monthly observations are isolated, immutable and duplicate safe', async () => {
  const t = await startTestApp();
  try {
    const seller = await t.demo('firma'),
      buyer = await t.demo('alici');
    const zoneId = (await seller('GET', '/auth/me')).body.companyZoneId;
    const client = await t.register({
      name: 'Test',
      email: randomUUID() + '@example.test',
      password: 'uzun-bir-parola',
      companyName: randomUUID(),
      zoneId,
    });
    const body = {
      kind: 'ELECTRICITY',
      period: '2025-01',
      unit: 'kWh',
      origin: 'METER',
      value: '14.9',
      method: 'Aylık toplam',
      source: randomUUID(),
    };
    assert.equal((await seller('POST', '/energy/monthly', body)).status, 409);
    assert.equal(
      (
        await client('POST', '/energy/monthly', {
          ...body,
          companyId: randomUUID(),
        })
      ).status,
      400,
    );
    const result = await Promise.all(
      [1, 2].map(() => client('POST', '/energy/monthly', body)),
    );
    assert.deepEqual(result.map((r) => r.status).sort(), [201, 409]);
    const mine = await client('GET', '/energy/monthly');
    assert.equal(mine.body[0].items[0].value, '14.9');
    assert.equal(mine.body[0].sectorMeanKwh, null);
    assert.ok(
      !JSON.stringify((await buyer('GET', '/energy/monthly')).body).includes(
        body.source,
      ),
    );
  } finally {
    await t.app.close();
  }
});
