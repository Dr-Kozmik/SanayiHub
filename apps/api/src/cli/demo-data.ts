/** Tamamen sentetik örnek veri. Gerçek firma, konum, ölçüm veya emisyon katsayısı içermez. */
export const DEMO_ZONE = { slug: 'antalya-serbest-bolge', name: 'Antalya Serbest Bölgesi', demoScene: 'kiyi' };
const M = 1 / 111_319.5; // Sahne merkezi 0°,0°: gerçek bir yerle karışmasın diye bilinçli seçim.

export interface DemoCompany { key: string; name: string; sector: string; x: number; y: number; w: number; d: number; h: number; kwh: number | null; products: string[] }
export const COMPANIES: DemoCompany[] = [
  { key: 'metal', name: 'Demo Yat Metal', sector: 'Metal', x: -200, y: -90, w: 130, d: 84, h: 16, kwh: 62, products: ['Alüminyum tekne gövdesi'] },
  { key: 'isleme', name: 'Demo Alüminyum İşleme', sector: 'Metal', x: 0, y: 90, w: 110, d: 76, h: 13, kwh: 48, products: ['CNC işlenmiş parça'] },
  { key: 'cephe', name: 'Demo Cephe Sistemleri', sector: 'Yapı', x: 200, y: -90, w: 96, d: 92, h: 12, kwh: 25, products: ['Cephe paneli'] },
  { key: 'havacilik', name: 'Demo Hassas Parça', sector: 'Makine', x: 200, y: 90, w: 84, d: 70, h: 10, kwh: 33, products: ['Hassas işlenmiş parça'] },
  { key: 'dokum', name: 'Demo Döküm', sector: 'Metal', x: -200, y: 90, w: 120, d: 70, h: 18, kwh: 110, products: ['Alüminyum döküm'] },
  { key: 'kompozit', name: 'Demo Kompozit Tekne', sector: 'Tekne', x: 0, y: -270, w: 130, d: 80, h: 17, kwh: 41, products: ['Kompozit tekne'] },
  { key: 'ambalaj', name: 'Demo Ambalaj', sector: 'Plastik', x: 200, y: 270, w: 100, d: 80, h: 11, kwh: null, products: ['Endüstriyel ambalaj'] },
  { key: 'depo', name: 'Demo Depolama', sector: 'Lojistik', x: 200, y: -270, w: 110, d: 90, h: 12, kwh: null, products: ['Depolama hizmeti'] },
];
export const center = (c: DemoCompany) => ({ lat: c.y * M, lon: c.x * M });
export function footprint(c: DemoCompany) {
  const p = (dx: number, dy: number) => [(c.x + dx * c.w / 2) * M, (c.y + dy * c.d / 2) * M];
  return { type: 'Polygon', coordinates: [[p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), p(-1, -1)]] };
}

export const MATERIALS = [
  { key: 'al-levha', name: 'Alüminyum levha (demo)', category: 'Metal', factor: '5.0000' },
  { key: 'al-talas', name: 'Alüminyum talaş (demo)', category: 'Metal', factor: '4.0000' },
  { key: 'palet', name: 'Ahşap palet (demo)', category: 'Ambalaj', factor: '0.5000' },
  { key: 'pp', name: 'Polipropilen kırpık (demo)', category: 'Plastik', factor: '1.2000' },
  { key: 'cam-elyaf', name: 'Cam elyaf kumaş (demo)', category: 'Kompozit', factor: null },
];
export const RULES = [{ from: 'al-levha', to: 'al-talas', note: 'Levha kırpıntısı ergitmede talaş yerine kullanılabilir; alaşım ve kaplama analizi gerekir' }];

interface DemoListing {
  key: string; company: string; material: string; kind: 'SUPPLY' | 'NEED'; title: string; grade?: string; accepted?: string[];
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
