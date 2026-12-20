/** Tamamen sentetik örnek veri. Gerçek firma, konum, ölçüm veya emisyon katsayısı içermez. */
export const DEMO_ZONE = process.env.PUBLIC_DEMO_ENABLED === 'true'
  ? { slug: 'sanayihub-demo', name: 'SİMBİYOZ Test Alanı (örnek veriler)', demoScene: 'aosb' }
  : { slug: 'antalya-osb', name: 'Antalya Organize Sanayi Bölgesi', demoScene: 'aosb' };
/** Örnek tesisler gerçek binalara değil, OSM'de binası olmayan parsellere konur. Sahne merkezi web'deki aosb.json ile aynıdır. */
const ORIGIN = { lon: 30.6205, lat: 37.0765 };
const M = 111_319.5;
const KX = M * Math.cos((ORIGIN.lat * Math.PI) / 180);

export interface DemoCompany { key: string; name: string; sector: string; x: number; y: number; angle: number; kwh: number | null; products: string[] }
export const COMPANIES: DemoCompany[] = [
  { key: 'metal', name: 'Demo Yat Metal', sector: 'Metal', x: 977, y: 838, angle: 111.8, kwh: 62, products: ['Alüminyum tekne gövdesi'] },
  { key: 'isleme', name: 'Demo Alüminyum İşleme', sector: 'Metal', x: 1110, y: 913, angle: -69.7, kwh: 48, products: ['CNC işlenmiş parça'] },
  { key: 'cephe', name: 'Demo Cephe Sistemleri', sector: 'Yapı', x: 949, y: 480, angle: -68.0, kwh: 25, products: ['Cephe paneli'] },
  { key: 'havacilik', name: 'Demo Hassas Parça', sector: 'Makine', x: 1065, y: 186, angle: -68.5, kwh: 33, products: ['Hassas işlenmiş parça'] },
  { key: 'dokum', name: 'Demo Döküm', sector: 'Metal', x: 826, y: 801, angle: -68.2, kwh: 110, products: ['Alüminyum döküm'] },
  { key: 'kompozit', name: 'Demo Kompozit Tekne', sector: 'Tekne', x: 1387, y: 265, angle: -67.3, kwh: 41, products: ['Kompozit tekne'] },
  { key: 'ambalaj', name: 'Demo Ambalaj', sector: 'Plastik', x: 1363, y: 42, angle: -145.3, kwh: null, products: ['Endüstriyel ambalaj'] },
  { key: 'depo', name: 'Demo Depolama', sector: 'Lojistik', x: 1117, y: -126, angle: -147.9, kwh: null, products: ['Depolama hizmeti'] },
];
export const center = (c: DemoCompany) => ({ lat: ORIGIN.lat + c.y / M, lon: ORIGIN.lon + c.x / KX });
export function footprint(c: DemoCompany) {
  const [cos, sin] = [Math.cos((c.angle * Math.PI) / 180), Math.sin((c.angle * Math.PI) / 180)];
  const p = (dx: number, dy: number) => [ORIGIN.lon + (c.x + dx * cos - dy * sin) / KX, ORIGIN.lat + (c.y + dx * sin + dy * cos) / M];
  return { type: 'Polygon', coordinates: [[p(-48, -30), p(48, -30), p(48, 30), p(-48, 30), p(-48, -30)]] };
}

export const MATERIALS = [
  { key: 'al-levha', name: 'Alüminyum levha (demo)', category: 'Metal', factor: '5.0000' },
  { key: 'al-talas', name: 'Alüminyum talaş (demo)', category: 'Metal', factor: '4.0000' },
  { key: 'palet', name: 'Ahşap palet (demo)', category: 'Ambalaj', factor: '0.5000' },
  { key: 'pp', name: 'Polipropilen kırpık (demo)', category: 'Plastik', factor: '1.2000' },
  { key: 'cam-elyaf', name: 'Cam elyaf kumaş (demo)', category: 'Kompozit', factor: null },
];
export const RULES = [{ from: 'al-levha', to: 'al-talas', note: 'Levha kırpıntısı ergitmede talaş yerine kullanılabilir; alaşım ve kaplama analizi gerekir' }];

export interface DemoListing {
  key: string; company: string; material: string; kind: 'SUPPLY' | 'NEED'; title: string; grade?: string; accepted?: string[];
  resourceType?: 'RAW_MATERIAL' | 'SURPLUS' | 'USED_EQUIPMENT';
  quantity: string; unit: string; price?: number; legal?: 'PRODUCT' | 'BY_PRODUCT' | 'WASTE' | 'UNKNOWN'; noDates?: boolean;
}
export const LISTINGS: DemoListing[] = [
  { key: 's-al', company: 'metal', material: 'al-levha', kind: 'SUPPLY', title: 'Üretim fazlası 6061 alüminyum levha', grade: '6061-T6', quantity: '1200', unit: 'kg', price: 9500, legal: 'BY_PRODUCT' },
  { key: 'n-al-1', company: 'isleme', material: 'al-levha', kind: 'NEED', title: 'CNC işleme için alüminyum levha', accepted: ['6061-T6', '6082-T6'], quantity: '500', unit: 'kg' },
  { key: 'n-al-2', company: 'cephe', material: 'al-levha', kind: 'NEED', title: 'Cephe alt konstrüksiyonu için levha', accepted: ['6061-T6'], quantity: '0.5', unit: 't' },
  { key: 'n-al-3', company: 'havacilik', material: 'al-levha', kind: 'NEED', title: 'Yüksek mukavemetli 7075 levha', accepted: ['7075-T6'], quantity: '300', unit: 'kg' },
  { key: 'n-al-4', company: 'dokum', material: 'al-talas', kind: 'NEED', title: 'Ergitme için alüminyum hurda', quantity: '2', unit: 't', noDates: true },
  { key: 's-palet', company: 'depo', material: 'palet', kind: 'SUPPLY', title: 'Kullanılmış 80×120 ahşap palet', grade: 'B', quantity: '140', unit: 'adet', price: 12000, legal: 'PRODUCT' },
  { key: 'n-palet', company: 'ambalaj', material: 'palet', kind: 'NEED', title: 'Sevkiyat için ahşap palet', accepted: ['A', 'B'], quantity: '200', unit: 'adet' },
  { key: 's-pp', company: 'ambalaj', material: 'pp', kind: 'SUPPLY', title: 'Baskısız PP üretim firesi', quantity: '850', unit: 'kg', legal: 'UNKNOWN' },
  { key: 's-elyaf', company: 'kompozit', material: 'cam-elyaf', kind: 'SUPPLY', title: 'Kesim artığı cam elyaf kumaş', quantity: '90', unit: 'kg', legal: 'WASTE' },
];
/** Presentation catalogue: entirely fictional, separate from stable QA fixtures. */
export const CATALOG_LISTINGS: DemoListing[] = [
  {"key":"catalog-s-al-sheet","company":"isleme","material":"al-levha","kind":"SUPPLY","title":"6061-T6 kesimden kalan levha stoğu","quantity":"620","unit":"kg","resourceType":"SURPLUS","legal":"PRODUCT","price":9200,"grade":"6061-T6"},
  {"key":"catalog-s-al-sheet-2","company":"cephe","material":"al-levha","kind":"SUPPLY","title":"6082-T6 kullanılmamış levha fazlası","quantity":"460","unit":"kg","resourceType":"SURPLUS","legal":"PRODUCT","price":10800,"grade":"6082-T6"},
  {"key":"catalog-s-al-chips","company":"isleme","material":"al-talas","kind":"SUPPLY","title":"Ayrıştırılmış alüminyum talaşı","quantity":"1800","unit":"kg","resourceType":"SURPLUS","legal":"UNKNOWN","price":3800},
  {"key":"catalog-s-profile","company":"metal","material":"al-profil","kind":"SUPPLY","title":"6063-T6 ekstrüzyon profil stok fazlası","quantity":"1100","unit":"kg","resourceType":"SURPLUS","legal":"PRODUCT","price":11600,"grade":"6063-T6"},
  {"key":"catalog-s-profile-2","company":"cephe","material":"al-profil","kind":"SUPPLY","title":"Eloksallı profil kesim artığı","quantity":"320","unit":"kg","resourceType":"SURPLUS","legal":"PRODUCT","price":8400,"grade":"6063-T6"},
  {"key":"catalog-s-pallet","company":"ambalaj","material":"palet","kind":"SUPPLY","title":"İkinci el 80×120 cm ahşap palet","quantity":"160","unit":"adet","resourceType":"SURPLUS","legal":"PRODUCT","price":13500,"grade":"B"},
  {"key":"catalog-s-pallet-2","company":"depo","material":"palet","kind":"SUPPLY","title":"Depodan çıkan kullanılmamış paletler","quantity":"90","unit":"adet","resourceType":"SURPLUS","legal":"PRODUCT","price":18500,"grade":"A"},
  {"key":"catalog-s-pp","company":"ambalaj","material":"pp","kind":"SUPPLY","title":"Ayrıştırılmış temiz PP kırpık","quantity":"940","unit":"kg","resourceType":"SURPLUS","legal":"PRODUCT","price":2700},
  {"key":"catalog-s-pe","company":"ambalaj","material":"pe-granul","kind":"SUPPLY","title":"PE granül kapalı torba fazlası","quantity":"1250","unit":"kg","resourceType":"SURPLUS","legal":"PRODUCT","price":3400},
  {"key":"catalog-s-fiber","company":"kompozit","material":"cam-elyaf","kind":"SUPPLY","title":"Dokuma cam elyaf kumaş rulo fazlası","quantity":"145","unit":"kg","resourceType":"SURPLUS","legal":"PRODUCT","price":5900},
  {"key":"catalog-n-al-sheet-1","company":"cephe","material":"al-levha","kind":"NEED","title":"6061-T6 levha toplu tedarik ihtiyacı","quantity":"1000","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":["6061-T6"]},
  {"key":"catalog-n-al-sheet-2","company":"metal","material":"al-levha","kind":"NEED","title":"Gövde parçaları için 6061-T6 levha","quantity":"750","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":["6061-T6"]},
  {"key":"catalog-n-al-sheet-3","company":"isleme","material":"al-levha","kind":"NEED","title":"İşleme partisi için 6061-T6 levha","quantity":"650","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":["6061-T6"]},
  {"key":"catalog-n-profile-1","company":"cephe","material":"al-profil","kind":"NEED","title":"Cephe projesi için 6063 profil","quantity":"600","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":["6063-T6"]},
  {"key":"catalog-n-profile-2","company":"isleme","material":"al-profil","kind":"NEED","title":"Montaj hattı için 6063 profil","quantity":"450","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":["6063-T6"]},
  {"key":"catalog-n-pallet-1","company":"metal","material":"palet","kind":"NEED","title":"İhracat hazırlığı için ahşap palet","quantity":"220","unit":"adet","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":["A","B"]},
  {"key":"catalog-n-pallet-2","company":"kompozit","material":"palet","kind":"NEED","title":"Sevkiyat partisi için 80×120 palet","quantity":"120","unit":"adet","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":["A","B"]},
  {"key":"catalog-n-pp-1","company":"kompozit","material":"pp","kind":"NEED","title":"Plastik yardımcı parçalar için temiz PP","quantity":"450","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":[]},
  {"key":"catalog-n-pp-2","company":"cephe","material":"pp","kind":"NEED","title":"Koruyucu ambalaj için PP kırpık","quantity":"500","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":[]},
  {"key":"catalog-n-pe-1","company":"metal","material":"pe-granul","kind":"NEED","title":"Koruyucu ambalaj üretimi için PE granül","quantity":"800","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":[]},
  {"key":"catalog-n-pe-2","company":"kompozit","material":"pe-granul","kind":"NEED","title":"Paketleme bileşenleri için PE granül","quantity":"600","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":[]},
  {"key":"catalog-n-fiber-1","company":"metal","material":"cam-elyaf","kind":"NEED","title":"Kompozit kalıp için dokuma cam elyaf","quantity":"180","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":[]},
  {"key":"catalog-n-fiber-2","company":"kompozit","material":"cam-elyaf","kind":"NEED","title":"Yeni üretim partisi için cam elyaf kumaş","quantity":"350","unit":"kg","resourceType":"RAW_MATERIAL","legal":"PRODUCT","accepted":[]},
  {"key":"catalog-n-chips","company":"dokum","material":"al-talas","kind":"NEED","title":"Alaşımı doğrulanmış alüminyum talaşı","quantity":"2000","unit":"kg","resourceType":"RAW_MATERIAL","legal":"UNKNOWN","accepted":[]},
];
export const CAPACITIES = [
  { key: 'cnc', company: 'isleme', kind: 'CNC', title: '5 eksen CNC tezgâhı', hourlyPriceMinor: 180000 },
  { key: 'vinc', company: 'metal', kind: 'CRANE', title: '10 ton tavan vinci', hourlyPriceMinor: 90000 },
  { key: 'depo', company: 'depo', kind: 'STORAGE', title: 'Kapalı depo, 200 m²', hourlyPriceMinor: null },
];
export const CARRIERS = [
  { key: 'hafif', name: 'Demo Taşıyıcı A', vehicle: 'Kapalı kamyonet', capacityKg: 1500, baseFeeMinor: 60000, perKmMinor: 4000 },
  { key: 'orta', name: 'Demo Taşıyıcı B', vehicle: 'Kamyon', capacityKg: 8000, baseFeeMinor: 140000, perKmMinor: 6500 },
];
export const USERS = [
  { email: 'firma@demo.simbiyoz.local', name: 'Demo Firma Yetkilisi', company: 'metal' },
  { email: 'alici@demo.simbiyoz.local', name: 'Demo Alıcı Yetkilisi', company: 'isleme' },
  { email: 'bolge@demo.simbiyoz.local', name: 'Demo Bölge Yöneticisi', company: null },
];

/** 14 günlük saatlik seri (UTC+3). Tekrarlanabilir: rastgelelik saatin karmasından gelir. */
export const ENERGY_DAYS = 14;
export const ENERGY_END = Date.parse('2026-12-20T00:00:00+03:00');
export function demoReadings(c: DemoCompany) {
  if (c.kwh === null) return [];
  const rows: { startAt: Date; kwh: string }[] = [];
  for (let i = ENERGY_DAYS * 24; i > 0; i--) {
    const startAt = new Date(ENERGY_END - i * 3_600_000);
    const local = new Date(startAt.getTime() + 3 * 3_600_000);
    const hour = local.getUTCHours();
    const weekend = [0, 6].includes(local.getUTCDay());
    const work = hour >= 8 && hour < 18 && !weekend;
    const noise = 0.92 + (((i * 7919 + c.kwh * 104_729) % 1000) / 1000) * 0.16;
    const drift = !work && i <= 7 * 24 && c.key === 'dokum' ? 1.6 : 1;
    const spike = c.key === 'isleme' && i >= 58 && i < 62 ? 2.4 : 1;
    rows.push({ startAt, kwh: (c.kwh * (work ? 1 : 0.28) * noise * drift * spike).toFixed(3) });
  }
  return rows;
}
