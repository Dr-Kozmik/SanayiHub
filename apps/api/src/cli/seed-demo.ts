/** Yinelenebilir demo tohumlama: yalnız demo-* kayıtlarını ekler, hiçbir şeyi silmez. */
import './env.js';
import { hashPassword, newToken } from '../auth/password.js';
import { DbService } from '../db.service.js';
import { seedShowcase, showcaseListings } from './demo-showcase.js';
import { MatchingService } from '../matching/matching.service.js';
import { CAPACITIES, CARRIERS, CATALOG_LISTINGS, center, COMPANIES, DEMO_ZONE, demoReadings, footprint, LISTINGS, MATERIALS, RULES, USERS } from './demo-data.js';

const showcase = process.argv.includes('--showcase');
const catalog = process.argv.includes('--catalog');
if (showcase) {
  const dbHost = new URL(process.env.DATABASE_URL ?? '').hostname;
  const isolatedDemo = process.env.PUBLIC_DEMO_ENABLED === 'true' && DEMO_ZONE.slug === 'sanayihub-demo';
  if (!isolatedDemo && (process.env.NODE_ENV === 'production' || !['localhost','127.0.0.1','[::1]'].includes(dbHost))) {
    throw Error('Genişletilmiş örnek veriler yalnız yerel geliştirme veritabanında oluşturulabilir');
  }
}
const db = new DbService();
const origin = 'DEMO' as const;
try {
  const zone = await db.industrialZone.upsert({ where: { slug: DEMO_ZONE.slug }, create: DEMO_ZONE, update: { demoScene: DEMO_ZONE.demoScene, ...(DEMO_ZONE.slug === 'sanayihub-demo' && { name: DEMO_ZONE.name }) } });
  const company = new Map<string, string>();
  const material = new Map<string, string>();
  const brands: Record<string, string> = {
    metal: 'Pruva Yat Metal', isleme: 'Aksen Alüminyum İşleme', cephe: 'Lina Cephe Sistemleri',
    havacilik: 'Mikronel Hassas Parça', dokum: 'Torosel Döküm', kompozit: 'Kalyon Kompozit Tekne',
    ambalaj: 'Paketera Ambalaj', depo: 'Rota Depolama',
  };
  for (const c of COMPANIES) {
    const externalId = `demo-${c.key}`;
    const data = {
      name: brands[c.key] ?? c.name, sector: c.sector, products: c.products, zoneId: zone.id, origin, status: 'ACTIVE' as const, activityType: 'Üretici',
      description: [c.sector, ...c.products].join(' · '),
    };
    await db.company.updateMany({ where: { externalId, origin, name: c.name }, data: { name: data.name } });
    if (showcase) await db.company.updateMany({ where: { externalId, origin, description: 'Sentetik demo kaydı. Gerçek bir firmayı temsil etmez.' }, data: { description: data.description } });
    const row = await db.company.upsert({ where: { externalId }, create: { externalId, ...data }, update: { zoneId: zone.id } });
    company.set(c.key, row.id);
    const geo = { name: data.name + ' Tesisi', footprint: footprint(c), ...center(c), heightM: null, geoSource: 'Sentetik örnek yerleşim (boş parsel)' };
    await db.facility.upsert({ where: { externalId }, create: { externalId, companyId: row.id, ...geo }, update: geo });
    await db.energyReading.createMany({
      data: demoReadings(c).map((r) => ({ ...r, companyId: row.id, minutes: 60, origin, sourceNote: 'Sentetik demo serisi' })), skipDuplicates: true,
    });
  }
  const materials = showcase || catalog ? [...MATERIALS,
    { key:'al-profil', name:'Alüminyum profil (demo)', category:'Metal', factor:'4.0000' },
    { key:'pe-granul', name:'PE granül (demo)', category:'Plastik', factor:null },
  ] : MATERIALS;
  for (const m of materials) {
    const externalId = `demo-${m.key}`;
    const name = m.name.replace(/ \(demo\)$/, '');
    await db.material.updateMany({ where: { externalId, origin, name: m.name }, data: { name } });
    const row = await db.material.upsert({ where: { externalId }, create: { externalId, name, category: m.category, origin }, update: {} });
    material.set(m.key, row.id);
    if (m.factor) {
      const factor = { kgCo2ePerKg: m.factor, source: 'Sentetik demo katsayısı; gerçek hesapta kullanılamaz', origin };
      await db.impactFactor.upsert({ where: { materialId_version: { materialId: row.id, version: 'demo-1' } }, create: { materialId: row.id, version: 'demo-1', ...factor }, update: {} });
    }
  }
  for (const r of RULES) {
    const key = { fromMaterialId: material.get(r.from)!, toMaterialId: material.get(r.to)! };
    await db.compatibilityRule.upsert({ where: { fromMaterialId_toMaterialId: key }, create: { ...key, note: r.note, origin }, update: {} });
  }
  const listings: string[] = [];
  const fixtureListings = [...LISTINGS, ...(showcase ? showcaseListings : []), ...(catalog ? CATALOG_LISTINGS : [])];
  for (const l of fixtureListings) {
    const externalId = `demo-${l.key}`;
    const description = [l.title, l.grade, l.accepted?.join(' / '), l.kind === 'SUPPLY' ? 'Teslim programı teklif aşamasında belirlenir.' : 'Uygun miktar ve teslim tarihini teklifinizde belirtin.'].filter(Boolean).join(' · ');
    if (showcase) await db.listing.updateMany({ where: { externalId, origin, description: 'Sentetik demo ilanı.' }, data: { description } });
    const row = await db.listing.upsert({
      where: { externalId }, update: {},
      create: {
        externalId, companyId: company.get(l.company)!, resourceType: l.resourceType, materialId: material.get(l.material)!, kind: l.kind, title: l.title, grade: l.grade ?? null,
        acceptedGrades: l.accepted ?? [], quantity: l.quantity, unit: l.unit, unitPriceMinor: l.price ?? null, legalClass: l.legal ?? 'UNKNOWN',
        availableFrom: l.noDates ? null : new Date('2026-12-01'), availableUntil: l.noDates ? null : new Date('2027-06-30'), status: 'ACTIVE', origin,
        description,
      },
    });
    listings.push(row.id);
    const direction = l.kind === 'SUPPLY' ? ('OUTPUT' as const) : ('INPUT' as const);
    await db.resourceFlow.upsert({
      where: { externalKey: externalId }, update: {},
      create: { externalKey: externalId, companyId: row.companyId, materialId: row.materialId, direction, flowType: direction === 'OUTPUT' ? 'YAN_URUN' : 'ANA_HAMMADDE', evidence: 'REPORTED', origin },
    });
  }
  for (const { key, company: owner, ...c } of CAPACITIES) {
    const externalId = `demo-${key}`;
    const description = key === 'cnc' ? 'Hassas alüminyum ve çelik parçalar için simultane işleme. STEP dosyası ile ön değerlendirme.' : key === 'vinc' ? 'Kapalı holde ağır kalıp ve ekipman transferi. Kaldırma planını talebinize ekleyin.' : 'Zemin kat, rampalı giriş ve paletli ürünler için kapalı stok alanı.';
    if (showcase) await db.capacity.updateMany({ where: { externalId, origin, description: 'Sentetik demo kapasitesi.' }, data: { description } });
    const data = { ...c, externalId, companyId: company.get(owner)!, origin, opensAt: new Date('2026-12-20T05:00:00Z'), closesAt: new Date('2027-06-30T15:00:00Z'), description };
    await db.capacity.upsert({ where: { externalId }, create: data, update: {} });
  }
  for (const { key, ...c } of CARRIERS) {
    const externalId = `demo-${key}`;
    const name = key === 'hafif' ? 'Sahil Ekspres' : 'Doruk Hat Lojistik';
    if (showcase) await db.carrier.updateMany({ where: { externalId, origin, name: c.name }, data: { name } });
    await db.carrier.upsert({ where: { externalId }, create: { externalId, origin, ...c, name }, update: {} });
  }
  for (const u of USERS) {
    const existing = await db.user.findUnique({ where: { email: u.email } });
    if (existing) {
      if (!u.company) await db.membership.updateMany({ where: { userId: existing.id, role: 'ZONE_MANAGER' }, data: { zoneId: zone.id } });
      continue;
    }
    // Demo hesaplarının kullanılabilir parolası yoktur; giriş yalnız DEMO_LOGIN_ENABLED ile.
    await db.user.create({
      data: {
        email: u.email, name: u.name, isDemo: true, passwordHash: await hashPassword(newToken()),
        memberships: { create: u.company ? { role: 'COMPANY_ADMIN', companyId: company.get(u.company)! } : { role: 'ZONE_MANAGER', zoneId: zone.id } },
      },
    });
  }
  const matching = new MatchingService(db);
  for (const id of listings) await matching.recompute(id);
  if (showcase) await seedShowcase(db, matching, zone.id, company);
  console.log(`Demo hazır: ${COMPANIES.length} firma, ${fixtureListings.length} ilan, ${await db.match.count()} eşleşme kaydı, ${await db.energyReading.count({ where: { origin } })} enerji ölçümü`);
} finally { await db.$disconnect(); }
