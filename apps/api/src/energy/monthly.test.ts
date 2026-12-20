import test from 'node:test';
import assert from 'node:assert/strict';
import { Prisma, type MetricKind } from '../generated/prisma/client.js';
import { energyCompany, monthlySchema, trends } from './monthly.js';
import type { Actor } from '../auth/actor.js';
const row = (
  period: string,
  value: number,
  kind: MetricKind = 'ELECTRICITY',
) => ({ period, kind, method: 'm', value: new Prisma.Decimal(value) });
test('forecast and production intensities require comparable, complete inputs', () => {
  const series = [row('2025-12', 10), row('2026-01', 20), row('2026-02', 30)];
  assert.equal(trends(series).forecastKwh, 20);
  assert.equal(trends([...series, row('2026-03', 30)]).deviationPct, 50);
  assert.equal(trends([...series, row('2026-04', 40)]).forecastKwh, null);
  assert.equal(
    trends([...series, { ...row('2026-03', 40), method: 'other' }]).forecastKwh,
    null,
  );
  const more = [
    ...series,
    row('2026-02', 3, 'PRODUCTION'),
    row('2026-02', 0, 'SCOPE1'),
  ];
  assert.equal(trends(more).data[0]?.electricityPerKg, 10);
  assert.equal(trends(more).data[0]?.carbonPerKg, null);
  assert.equal(
    trends([...more, row('2026-02', 9, 'SCOPE2')]).data[0]?.carbonPerKg,
    3,
  );
  assert.equal(
    trends([row('2026-01', 0, 'PRODUCTION'), ...series]).data[1]
      ?.electricityPerKg,
    null,
  );
});
test('monthly metrics reject wrong units, future, incomplete factors and unauthorized roles', () => {
  const body = {
    kind: 'GAS',
    period: '2025-01',
    unit: 'm3',
    origin: 'DECLARED',
    value: '0',
    method: 'fatura',
    source: 'firma',
  };
  assert.ok(monthlySchema.safeParse(body).success);
  for (const change of [
    { unit: 'kWh' },
    { value: '-1' },
    { period: '2099-01' },
    { companyId: 'x' },
    { kind: 'SCOPE2', unit: 'kgCO2e', origin: 'ESTIMATE' },
  ])
    assert.ok(!monthlySchema.safeParse({ ...body, ...change }).success);
  assert.throws(() =>
    energyCompany({ companyId: 'org', specialty: 'LOGISTICS' } as Actor),
  );
  assert.equal(
    energyCompany({ companyId: 'org', specialty: 'ENERGY' } as Actor),
    'org',
  );
});
