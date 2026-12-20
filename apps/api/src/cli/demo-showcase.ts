import { seedMachines } from './demo-machines.js';
import type { Actor } from '../auth/actor.js';
import type { DbService } from '../db.service.js';
import { DealsService } from '../deals/deals.service.js';
import type { MetricKind } from '../generated/prisma/client.js';
import { LogisticsService } from '../logistics/logistics.service.js';
import type { MatchingService } from '../matching/matching.service.js';
import type { DemoListing } from './demo-data.js';

export const showcaseListings: DemoListing[] = [
  {
    key: 'showcase-profile',
    company: 'metal',
    material: 'al-profil',
    kind: 'SUPPLY',
    title: 'Eloksallı alüminyum profil stoğu',
    quantity: '1800',
    unit: 'kg',
    price: 11800,
    grade: '6063-T6',
    legal: 'PRODUCT',
    resourceType: 'SURPLUS',
    noDates: true,
  },
  {
    key: 'showcase-pp',
    company: 'ambalaj',
    material: 'pp',
    kind: 'SUPPLY',
    title: 'Mavi PP granül · 25 kg torbalar',
    quantity: '650',
    unit: 'kg',
    price: 3350,
    legal: 'PRODUCT',
    resourceType: 'RAW_MATERIAL',
    noDates: true,
  },
  {
    key: 'showcase-palet',
    company: 'depo',
    material: 'palet',
    kind: 'SUPPLY',
    title: 'Isıl işlemli 80×120 sevkiyat paleti',
    quantity: '240',
    unit: 'adet',
    price: 17500,
    legal: 'PRODUCT',
    resourceType: 'SURPLUS',
    noDates: true,
  },
  {
    key: 'showcase-elyaf',
    company: 'kompozit',
    material: 'cam-elyaf',
    kind: 'SUPPLY',
    title: '300 g/m² dokuma cam elyaf rulosu',
    quantity: '150',
    unit: 'kg',
    price: 5400,
    legal: 'PRODUCT',
    resourceType: 'RAW_MATERIAL',
    noDates: true,
  },
  {
    key: 'showcase-pn',
    company: 'cephe',
    material: 'al-profil',
    kind: 'NEED',
    title: 'Cephe montajı için 6063 profil',
    quantity: '400',
    unit: 'kg',
    accepted: ['6063-T6'],
    resourceType: 'RAW_MATERIAL',
    noDates: true,
  },
  {
    key: 'showcase-fn',
    company: 'metal',
    material: 'cam-elyaf',
    kind: 'NEED',
    title: 'Kalıp çalışması için dokuma cam elyaf',
    quantity: '300',
    unit: 'kg',
    resourceType: 'RAW_MATERIAL',
    noDates: true,
  },
  {
    key: 'showcase-poly',
    company: 'ambalaj',
    material: 'pe-granul',
    kind: 'SUPPLY',
    title: 'Geri kazanılmış PE granül stok fazlası',
    quantity: '1300',
    unit: 'kg',
    price: 2810,
    legal: 'PRODUCT',
    resourceType: 'SURPLUS',
    noDates: true,
  },
];

export async function seedShowcase(
  db: DbService,
  matching: MatchingService,
  zoneId: string,
  companies: Map<string, string>,
) {
  const deals = new DealsService(db, matching);
  const logistics = new LogisticsService(db, matching);

  async function demoActor(companyKey: string): Promise<Actor> {
    const company = await db.company.findUniqueOrThrow({
      where: { externalId: 'demo-' + companyKey },
    });
    if (company.origin !== 'DEMO' || company.zoneId !== zoneId)
      throw Error('Beklenen demo firması bulunamadı');
    const member = await db.membership.findFirstOrThrow({
      where: {
        companyId: company.id,
        role: 'COMPANY_ADMIN',
        user: { isDemo: true },
      },
      include: { user: true },
    });
    return {
      companyId: company.id,
      companyZoneId: zoneId,
      isCompanyAdmin: true,
      isPlatformAdmin: false,
      userId: member.userId,
      name: member.user.name,
      email: member.user.email,
      managedZoneIds: [],
    };
  }

  await seedMachines(db, zoneId);
  const seller = await demoActor('metal');
  const buyer = await demoActor('isleme');
  const listing = await db.listing.findUniqueOrThrow({
    where: { externalId: 'demo-showcase-profile' },
  });
  if (listing.origin !== 'DEMO' || listing.companyId !== seller.companyId)
    throw Error('Beklenen demo ilanı bulunamadı');

  for (const sample of [
    { key: 'pending', quantity: '320' },
    { key: 'planned', quantity: '240' },
    { key: 'delivered', quantity: '410' },
    { key: 'shared-a', quantity: '110' },
    { key: 'shared-b', quantity: '120' },
  ]) {
    const offer = await deals.create(
      buyer,
      {
        listingId: listing.id,
        quantity: sample.quantity,
        unitPriceMinor: 11800,
        message: 'Örnek teklif. Üretim partisinin kalan profilleri için talep.',
      },
      'demo-showcase-' + sample.key,
    );
    if (sample.key === 'pending') continue;
    if (
      offer.status === 'PENDING' &&
      offer.turnCompanyId === seller.companyId
    ) {
      await deals.decide(seller, offer.id, {
        action: 'accept',
        version: offer.version,
      });
    }
    const agreement = await db.agreement.findUnique({
      where: { offerId: offer.id },
      include: { shipment: true },
    });
    if (!agreement) continue;
    // Timings are relative so a fresh demo can start on any day.
    const start = Date.now() + (sample.key === 'delivered' ? -1 : 72) * 3_600_000;
    let shipment =
      agreement.shipment ??
      (await logistics.create(seller, {
        agreementId: agreement.id,
        ...(sample.key.startsWith('shared-')
          ? { vehicleMode: 'SHARED' as const }
          : { vehicleMode: 'OWN' as const, vehicleLabel: 'Kapalı kasa araç', capacityKg: 1500 }),
        cargoClass: 'Paletli metal profil',
        forklift: true,
        windowStart: new Date(start).toISOString(),
        windowEnd: new Date(start + 4 * 3_600_000).toISOString(),
      }));
    if (
      sample.key !== 'delivered' ||
      shipment.windowEnd.getTime() <= Date.now()
    )
      continue;
    if (shipment.status === 'PLANNED')
      shipment = await logistics.advance(seller, shipment.id, {
        action: 'confirm',
      });
    if (shipment.status === 'CONFIRMED')
      shipment = await logistics.advance(seller, shipment.id, {
        action: 'pickup',
        proof: 'Örnek depo çıkış formu DEMO-01',
      });
    if (shipment.status === 'PICKED_UP')
      await logistics.advance(buyer, shipment.id, {
        action: 'deliver',
        proof: 'Örnek teslim fişi DEMO-01',
      });
  }

  const metrics: { kind: MetricKind; unit: string; values: number[] }[] = [
    {
      kind: 'ELECTRICITY',
      unit: 'kWh',
      values: [17900, 18630, 17250, 20510, 19400, 24600],
    },
    { kind: 'GAS', unit: 'm3', values: [670, 650, 710, 760, 900, 1100] },
    { kind: 'WATER', unit: 'm3', values: [410, 432, 390, 450, 472, 480] },
    {
      kind: 'RENEWABLE',
      unit: 'kWh',
      values: [2700, 3200, 3240, 2890, 2500, 2090],
    },
    {
      kind: 'PRODUCTION',
      unit: 'kg',
      values: [15200, 16300, 15000, 16800, 16700, 18100],
    },
    { kind: 'WASTE', unit: 'kg', values: [710, 740, 620, 810, 740, 790] },
    {
      kind: 'SCOPE1',
      unit: 'kgCO2e',
      values: [1450, 1500, 1540, 1610, 1930, 2100],
    },
    {
      kind: 'SCOPE2',
      unit: 'kgCO2e',
      values: [7050, 7320, 6760, 8130, 7560, 9510],
    },
    {
      kind: 'SCOPE3',
      unit: 'kgCO2e',
      values: [3780, 4000, 3660, 4110, 4280, 4520],
    },
  ];
  const demoCompanies = await db.company.findMany({
    where: {
      id: {
        in: ['metal', 'isleme'].flatMap((key) => companies.get(key) ?? []),
      },
      origin: 'DEMO',
      zoneId,
    },
  });
  const periods = Array.from({ length: 6 }, (_, index) => {
    const now = new Date(Date.now() + 3 * 3_600_000);
    return new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6 + index, 1),
    )
      .toISOString()
      .slice(0, 7);
  });
  await db.monthlyMetric.createMany({
    data: demoCompanies.flatMap((company) =>
      metrics.flatMap(({ kind, unit, values }) =>
        periods.map((period, i) => ({
          companyId: company.id,
          period,
          kind,
          unit,
          value: Math.round(
            values[i]! * (company.id === buyer.companyId ? 0.72 : 1),
          ),
          origin: 'DEMO' as const,
          source: 'SİMBİYOZ sentetik veri seti',
          method: 'Örnek aylık tesis toplamı',
        })),
      ),
    ),
    skipDuplicates: true,
  });
}
