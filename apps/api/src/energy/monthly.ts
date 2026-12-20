import { ConflictException, ForbiddenException } from '@nestjs/common';
import { z } from 'zod';
import { requireCompany, type Actor } from '../auth/actor.js';
import { audit } from '../common/audit.js';
import { text } from '../common/http.js';
import type { DbService } from '../db.service.js';
import type { MetricKind, MonthlyMetric } from '../generated/prisma/client.js';
import { localDay } from './analysis.js';

const units = {
  ELECTRICITY: 'kWh',
  GAS: 'm3',
  WATER: 'm3',
  RENEWABLE: 'kWh',
  PRODUCTION: 'kg',
  WASTE: 'kg',
  SCOPE1: 'kgCO2e',
  SCOPE2: 'kgCO2e',
  SCOPE3: 'kgCO2e',
} satisfies Record<MetricKind, string>;
export const monthlySchema = z
  .strictObject({
    kind: z.enum(Object.keys(units) as MetricKind[]),
    period: z
      .string()
      .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
      .refine(
        (m) => m < localDay(new Date()).slice(0, 7),
        'Yalnız tamamlanan aylar',
      ),
    value: z.string().regex(/^\d{1,12}(\.\d{1,6})?$/),
    unit: z.enum(['kWh', 'm3', 'kg', 'kgCO2e']),
    origin: z.enum(['METER', 'DECLARED', 'ESTIMATE', 'DEMO']),
    source: text(300),
    method: text(250),
    factor: text(100).optional(),
    factorSource: text(300).optional(),
    factorVersion: text(100).optional(),
    benchmark: z.boolean().default(false),
  })
  .superRefine((r, ctx) => {
    if (units[r.kind] !== r.unit)
      ctx.addIssue({
        code: 'custom',
        path: ['unit'],
        message: 'Beklenen birim ' + units[r.kind],
      });
    if (r.kind.startsWith('SCOPE') && r.origin === 'METER')
      ctx.addIssue({
        code: 'custom',
        path: ['origin'],
        message: 'Emisyon için hesap veya beyan gerekir',
      });
    if (
      ((r.kind.startsWith('SCOPE') && r.origin === 'ESTIMATE') ||
        r.factor ||
        r.factorSource ||
        r.factorVersion) &&
      !(r.factor && r.factorSource && r.factorVersion)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['factor'],
        message: 'Faktörü birimi, kaynağı ve sürümüyle girin',
      });
    if (r.benchmark && (r.origin === 'DEMO' || r.origin === 'ESTIMATE'))
      ctx.addIssue({
        code: 'custom',
        path: ['benchmark'],
        message: 'Tahmin ve demo kıyaslamaya katılmaz',
      });
  });
export function energyCompany(a: Actor) {
  if (!a.isCompanyAdmin && a.specialty !== 'ENERGY')
    throw new ForbiddenException('Enerji yetkisi gerekir');
  return requireCompany(a);
}
export async function recordMetric(
  db: DbService,
  a: Actor,
  entry: z.output<typeof monthlySchema>,
) {
  const companyId = energyCompany(a);
  const company = await db.company.findUniqueOrThrow({
    where: { id: companyId },
    select: { origin: true },
  });
  if (company.origin === 'DEMO' && entry.origin !== 'DEMO')
    throw new ConflictException('Bu firma için yalnızca simülasyon kayıtları girilebilir.');
  if (entry.benchmark && !a.isCompanyAdmin)
    throw new ForbiddenException(
      'Kıyaslama için firma yöneticisi onayı gerekir.',
    );
  return db.$transaction(async (tx) => {
    const { count } = await tx.monthlyMetric.createMany({
      data: [{ companyId, ...entry }],
      skipDuplicates: true,
    });
    if (!count)
      throw new ConflictException(
        'Bu ay, gösterge ve kaynak türü için kayıt zaten var.',
      );
    await audit(tx, a, 'energy.monthly.create', companyId);
    return { written: count };
  });
}
const rounded = (n: number) => Math.round(n * 1e6) / 1e6;
export function trends(
  rows: Pick<MonthlyMetric, 'period' | 'kind' | 'value' | 'method'>[],
) {
  const periods = [...new Set(rows.map((r) => r.period))].sort().reverse();
  const data = periods.map((period) => {
    const entries = rows.filter((r) => r.period === period);
    const get = (k: MetricKind) =>
      entries.find((r) => r.kind === k)?.value.toNumber();
    const kg = get('PRODUCTION'),
      elec = get('ELECTRICITY'),
      s1 = get('SCOPE1'),
      s2 = get('SCOPE2');
    return {
      period,
      electricityPerKg: kg && elec !== undefined ? rounded(elec / kg) : null,
      carbonPerKg:
        kg && s1 !== undefined && s2 !== undefined
          ? rounded((s1 + s2) / kg)
          : null,
    };
  });
  const months = rows
    .filter((r) => r.kind === 'ELECTRICITY')
    .sort((a, b) => b.period.localeCompare(a.period))
    .slice(0, 4);
  const ordinal = (p: string) =>
    Number(p.slice(0, 4)) * 12 + Number(p.slice(-2));
  const consecutive = (n: number) =>
    months.length >= n &&
    months
      .slice(0, n)
      .every(
        (m, i) =>
          m.method === months[0]!.method &&
          ordinal(m.period) + i === ordinal(months[0]!.period),
      );
  const mean = (offset: number) =>
    months
      .slice(offset, offset + 3)
      .reduce((sum, m) => sum + m.value.toNumber(), 0) / 3;
  const prior = consecutive(4) ? mean(1) : null;
  const deviationPct = prior
    ? rounded(100 * (months[0]!.value.toNumber() / prior - 1))
    : null;
  return {
    data,
    forecastAfter: months[0]?.period ?? null,
    forecastKwh: consecutive(3) ? rounded(mean(0)) : null,
    deviationPct,
  };
}
export async function monthlyReport(db: DbService, a: Actor) {
  const companyId = energyCompany(a);
  const rows = await db.monthlyMetric.findMany({
    where: { companyId },
    orderBy: [{ period: 'desc' }, { kind: 'asc' }],
  });
  const company = await db.company.findUniqueOrThrow({
    where: { id: companyId },
    select: { sector: true, zoneId: true, status: true },
  });
  return Promise.all(
    [...new Set(rows.map((r) => r.origin))].map(async (origin) => {
      const items = rows.filter((r) => r.origin === origin);
      const latest = items.find((r) => r.kind === 'ELECTRICITY');
      let sectorMeanKwh: number | null = null;
      if (company.status === 'ACTIVE' && latest?.benchmark && company.sector) {
        const peer = await db.monthlyMetric.aggregate({
          where: {
            companyId: { not: companyId },
            company: {
              sector: company.sector,
              zoneId: company.zoneId,
              status: 'ACTIVE',
              origin: { not: 'DEMO' },
            },
            kind: 'ELECTRICITY',
            period: latest.period,
            origin,
            benchmark: true,
          },
          _count: true,
          _avg: { value: true },
        });
        if (peer._count >= 3 && peer._avg.value)
          sectorMeanKwh = rounded(peer._avg.value.toNumber());
      }
      return { origin, items, sectorMeanKwh, ...trends(items) };
    }),
  );
}
