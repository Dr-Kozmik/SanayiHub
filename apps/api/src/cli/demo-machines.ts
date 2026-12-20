import type { DbService } from '../db.service.js';

const machines = [
  [
    'laser',
    'cephe',
    'LASER',
    '6 kW fiber lazer kesim',
    '1.500 × 3.000 mm tabla. Paslanmaz ve karbon çeliği için DXF dosyasıyla kesim.',
    145000,
  ],
  [
    'cmm',
    'havacilik',
    'TEST',
    '3 boyutlu koordinat ölçüm',
    '700 × 700 × 600 mm ölçüm hacmi. Parça bazında boyutsal kontrol ve raporlama.',
    95000,
  ],
  [
    'boya',
    'dokum',
    'PAINT',
    'Elektrostatik toz boya hattı',
    '3 metreye kadar metal profiller için askılı hat. RAL kodunu talepte belirtin.',
    75000,
  ],
  [
    'pres',
    'ambalaj',
    'OTHER',
    '160 ton enjeksiyon presi',
    'PP ve PE parçalar için küçük seri üretim. Kalıp bağlantısı önceden kontrol edilir.',
    110000,
  ],
  [
    'router',
    'kompozit',
    'CNC',
    'CNC router · 2 × 4 m',
    'Kompozit panel ve kontrplak için vakum tablalı, üç eksenli işleme merkezi.',
    125000,
  ],
  [
    'abkant',
    'metal',
    'OTHER',
    'Hidrolik abkant pres',
    '3.100 mm büküm boyu ve 135 ton baskı gücü. Teknik çizime göre kalıp seçimi.',
    85000,
  ],
] as const;

export async function seedMachines(db: DbService, zoneId: string) {
  const hour = 3600000;
  const base = Math.ceil(Date.now() / hour) * hour;
  const companies = await db.company.findMany({
    where: { zoneId, origin: 'DEMO' },
    select: { externalId: true, id: true },
  });
  const id = (key: string) => {
    const company = companies.find((c) => c.externalId === 'demo-' + key);
    if (!company) throw Error('Firma bulunamadı: ' + key);
    return company.id;
  };
  for (const [
    key,
    owner,
    kind,
    title,
    description,
    hourlyPriceMinor,
  ] of machines) {
    const externalId = 'demo-machine-' + key;
    const companyId = id(owner);
    const row = await db.capacity.upsert({
      where: { externalId },
      update: {},
      create: {
        externalId,
        origin: 'DEMO',
        companyId,
        kind,
        title,
        description,
        hourlyPriceMinor,
        opensAt: new Date(base),
        closesAt: new Date(base + 90 * 24 * hour),
      },
    });
    if (!row.active || row.origin !== 'DEMO' || row.companyId !== companyId)
      continue;
    const slot =
      key === 'laser' ? 1 : key === 'abkant' ? 2 : key === 'cmm' ? 3 : 0;
    if (!slot) continue;
    const startAt = new Date(base + slot * 24 * hour),
      endAt = new Date(+startAt + 4 * hour);
    if (startAt < row.opensAt || endAt > row.closesAt) continue;
    if (
      await db.capacityReservation.count({
        where: {
          capacityId: row.id,
          startAt: { lt: endAt },
          endAt: { gt: startAt },
          status: { in: ['APPROVED', 'REQUESTED'] },
        },
      })
    )
      continue;
    await db.capacityReservation.createMany({
      skipDuplicates: true,
      data: [
        {
          id: 'a7f917ce-3fcd-42c2-b716-22be5242000' + slot,
          capacityId: row.id,
          companyId: id(slot === 1 ? 'metal' : 'isleme'),
          startAt,
          endAt,
          status: slot === 2 ? 'REQUESTED' : 'APPROVED',
          note: [
            '',
            '2 mm paslanmaz panel kesimi',
            '24 adet braket için 90° büküm',
            'İlk parça boyut kontrolü',
          ][slot],
        },
      ],
    });
  }
}
