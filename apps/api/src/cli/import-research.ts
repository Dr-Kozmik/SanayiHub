/** Araştırma CSV aktarımı. Varsayılan: yalnız doğrulama (dry-run). Yazmak için --apply. Kaynak dosyalar değiştirilmez. */
import './env.js';
import { mappedPoint } from '../directory/location.js';
import { z } from 'zod';
import { relationData } from './relation.js';
import { readFile } from 'node:fs/promises';
import { repoPath } from './env.js';
import { parseCsv } from './csv.js';
import { DbService } from '../db.service.js';
import type { Evidence } from '../generated/prisma/client.js';

const ZONE = { slug: 'antalya-osb', name: 'Antalya Organize Sanayi Bölgesi' };
const INPUTS = ['ANA_HAMMADDE', 'YARDIMCI_MALZEME', 'POTANSIYEL_IKINCIL_HAMMADDE'];
const OUTPUTS = ['URUN', 'YAN_URUN', 'ATIK'];
const EVIDENCE: Record<string, Evidence> = { 'DOĞRUDAN DOĞRULANMIŞ': 'REPORTED', 'TEKNİK ÇIKARIM': 'INFERRED', BİLİNMİYOR: 'UNKNOWN' };
const known = (v?: string) => (v && !/^(bilinmiyor|yok|-)$/i.test(v) ? v : null);
const http = z.url({ protocol: /^https?$/ });
const url = (v?: string) => http.safeParse(v).success ? v! : null;
const list = (v?: string) => (known(v) ? v!.split('|').map((x) => x.trim()).filter((x) => known(x)) : []);
const load = async (name: string) => parseCsv(await readFile(repoPath(`data/${name}.csv`), 'utf8'));

async function chunked<T>(items: T[], run: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += 8) await Promise.all(items.slice(i, i + 8).map(run));
}

const apply = process.argv.includes('--apply');
const [companies, materials, flows, relations] = await Promise.all(
  ['antalya_osb_firmalar_zenginlestirilmis', 'malzeme_sozlugu', 'antalya_osb_malzeme_akislari', 'antalya_osb_iliskiler'].map(load),
) as [Record<string, string>[], Record<string, string>[], Record<string, string>[], Record<string, string>[]];

interface Location { company: string; osmWayId: number; evidence: string; footprint: [number, number][] }
const { facilities: locations } = JSON.parse(await readFile(repoPath('data/normalized/aosb_tesis_konumlari.json'), 'utf8')) as { facilities: Location[] };
const errors: string[] = [];
const unique = (rows: Record<string, string>[], key: (r: Record<string, string>) => string, label: string) => {
  const seen = new Set<string>();
  return rows.filter((r, i) => {
    const k = key(r);
    if (!k || seen.has(k)) { errors.push(`${label} satır ${i + 2}: ${k ? `yinelenen anahtar ${k}` : 'anahtar yok'}`); return false; }
    seen.add(k);
    return true;
  });
};
const okCompanies = unique(companies, (r) => r.Kayit_ID!, 'firma').filter((r) => r['Firma Adı'] || (errors.push(`firma ${r.Kayit_ID}: ad yok`), false));
const okMaterials = unique(materials, (r) => r.Malzeme_ID!, 'malzeme');
const companyIds = new Set(okCompanies.map((r) => r.Kayit_ID!));
const materialIds = new Set(okMaterials.map((r) => r.Malzeme_ID!));
const flowKey = (r: Record<string, string>) => `${r.Kayit_ID}|${r.Malzeme_ID}|${r.Akis_Turu}`;
const okFlows = unique(flows, flowKey, 'akış').filter((r) => {
  const valid = companyIds.has(r.Kayit_ID!) && materialIds.has(r.Malzeme_ID!) && [...INPUTS, ...OUTPUTS].includes(r.Akis_Turu!) && EVIDENCE[r.Kanit_Durumu!];
  if (known(r.Kaynak_URL) && !url(r.Kaynak_URL)) errors.push(`akış ${flowKey(r)}: geçersiz URL`);
  if (known(r.Erisim_Tarihi) && !z.iso.date().safeParse(r.Erisim_Tarihi).success) errors.push(`akış ${flowKey(r)}: geçersiz tarih`);
  if (!valid) errors.push(`akış ${flowKey(r)}: geçersiz başvuru veya değer`);
  return valid;
});
const okRelations = unique(relations, (r) => r.iliski_id!, 'ilişki').flatMap(r=>{
  try { return [relationData(r, companyIds, materialIds)]; }
  catch(e){ errors.push(`ilişki ${r.iliski_id}: geçersiz alan ${(e as Error).message}`); return []; }
});
const named = new Map(okCompanies.map((r) => [r['Firma Adı'], r.Kayit_ID!]));
const ways = new Set<number>();
const okLocations = locations.filter((l) => {
  const matches = okCompanies.filter(r => r['Firma Adı'] === l.company);
  const valid = matches.length === 1 && Number.isSafeInteger(l.osmWayId) && l.osmWayId > 0 && !ways.has(l.osmWayId)
    && mappedPoint({lat:l.footprint[0]?.[1] ?? null,lon:l.footprint[0]?.[0] ?? null,
      geoSource:l.evidence, footprint:{type:'Polygon',coordinates:[l.footprint]}});
  if (!valid) errors.push(`konum ${l.osmWayId}: firma, kaynak veya geometriyi inceleyin`);
  ways.add(l.osmWayId);
  return valid;
});
if (errors.length) process.exitCode = 1;
console.log(`Haritada adı yazan ve firmayla eşleşen bina: ${okLocations.length}`);
console.log(`Geçerli: ${okCompanies.length} firma, ${okMaterials.length} malzeme, ${okFlows.length} akış, ${okRelations.length} aday ilişki`);
console.log(`Olası mükerrer notu olan firma: ${okCompanies.filter((r) => known(r.Olasi_Mukerrer_Kayit)).length}; kaynak URL'si olmayan akış: ${okFlows.filter((r) => !url(r.Kaynak_URL)).length}`);
console.log(`Sorunlu satır: ${errors.length}${errors.length ? `\n  ${errors.slice(0, 20).join('\n  ')}` : ''}`);
if (apply && errors.length) throw Error("Aktarım durduruldu. Geçersiz satırlar düzeltilmeli.");
if (!apply) {
  console.log('Dry-run: veritabanına yazılmadı. Yazmak için --apply.');
} else {
  const db = new DbService();
  try {
    const zone = await db.industrialZone.upsert({ where: { slug: ZONE.slug }, create: ZONE, update: {} });
    const conflicts = await db.company.count({ where: { externalId:{in:[...companyIds]},zoneId:{not:zone.id} } });
    if (conflicts) throw Error('Firma kimlikleri başka bir bölgede kayıtlı. Aktarım durduruldu.');
    // Üyesi olan (sahiplenilmiş) firma profili araştırma verisiyle ezilmez.
    const claimed = new Set((await db.company.findMany({ where: { externalId: { startsWith: 'AOSB-' }, memberships: { some: {} } }, select: { externalId: true } })).map((c) => c.externalId));
    await chunked(okCompanies.filter((r) => !claimed.has(r.Kayit_ID!)), (r) => {
      const data = {
        zoneId: zone.id, name: r['Firma Adı']!, sector: known(r['Sektör']), website: url(r.Dogrulanmis_Web_Sitesi) ?? url(r['Web Sitesi']),
        activityType: known(r.Faaliyet_Turu), description: known(r.Arastirma_Notlari), products: list(r.Uretilen_Urunler), processes: list(r.Uretim_Prosesleri),
        duplicateNote: known(r.Olasi_Mukerrer_Kayit), sourceUrl: url(r.Dogrulanmis_Web_Sitesi) ?? url(r['Web Sitesi']), origin: 'RESEARCH' as const,
      };
      return db.company.upsert({ where: { externalId: r.Kayit_ID! }, create: { externalId: r.Kayit_ID!, status: 'ACTIVE', ...data }, update: data });
    });
    await chunked(okMaterials, (r) => {
      const data = { name: r.Standart_Malzeme_Adi!, category: r.Malzeme_Kategorisi!, note: known(r.Aciklama_Ve_Standart_Notu), origin: 'RESEARCH' as const };
      return db.material.upsert({ where: { externalId: r.Malzeme_ID! }, create: { externalId: r.Malzeme_ID!, ...data }, update: data });
    });
    const ids = async (rows: Promise<{ id: string; externalId: string | null }[]>) => new Map((await rows).map((x) => [x.externalId, x.id]));
    const c = await ids(db.company.findMany({ where: { externalId: { not: null } }, select: { id: true, externalId: true } }));
    const m = await ids(db.material.findMany({ select: { id: true, externalId: true } }));
    await chunked(okFlows, (r) => {
      const data = {
        companyId: c.get(r.Kayit_ID!)!, materialId: m.get(r.Malzeme_ID!)!, direction: INPUTS.includes(r.Akis_Turu!) ? ('INPUT' as const) : ('OUTPUT' as const),
        flowType: r.Akis_Turu!, process: known(r.Uretim_Prosesi), form: known(r.Fiziksel_Form), purity: known(r.Saflik_Veya_Kirlilik),
        evidence: EVIDENCE[r.Kanit_Durumu!]!, scope: known(r.Bilginin_Kapsami), rationale: known(r.Cikarim_Gerekcesi), sourceUrl: url(r.Kaynak_URL),
        accessedAt: /^\d{4}-\d{2}-\d{2}$/.test(r.Erisim_Tarihi!) ? new Date(r.Erisim_Tarihi!) : null, origin: 'RESEARCH' as const,
      };
      return db.resourceFlow.upsert({ where: { externalKey: flowKey(r) }, create: { externalKey: flowKey(r), ...data }, update: data });
    });
    // Both endpoints and all provenance fields change together, or none do.
    await db.$transaction(okRelations.map(({externalId, giver, receiver, giverMaterial, receiverMaterial, fields})=>{
      const data = {...fields, giverId:c.get(giver)!, receiverId:c.get(receiver)!,
        giverMaterialId:m.get(giverMaterial)!, receiverMaterialId:m.get(receiverMaterial)!};
      return db.researchRelation.upsert({where:{externalId},create:{externalId,...data},update:data});
    }));
    for (const l of okLocations) {
      const ring = l.footprint.slice(0, -1);
      const mean = (k: 0 | 1) => ring.reduce((t, p) => t + p[k], 0) / ring.length;
      const data = { companyId: c.get(named.get(l.company)!)!, name: 'Antalya OSB tesisi', footprint: { type: 'Polygon', coordinates: [l.footprint] }, lon: mean(0), lat: mean(1), geoSource: `OpenStreetMap way/${l.osmWayId}: ${l.evidence}` };
      await db.facility.upsert({ where: { externalId: `osm-way-${l.osmWayId}` }, create: { externalId: `osm-way-${l.osmWayId}`, ...data }, update: data });
    }
    console.log('Aktarım tamamlandı (yinelenebilir; sahiplenilmiş firma atlanan:', `${claimed.size}).`);
  } finally { await db.$disconnect(); }
}
