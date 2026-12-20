import { z } from 'zod';

/** Kural tabanlı niyet çözümleme: model gerekmez, aynı metin aynı sonucu verir. */
export const INTENTS = ['overview', 'resource_match', 'energy_analysis', 'ecosystem_query', 'operations', 'unsupported'] as const;
export const intentSchema = z.strictObject({
  intent: z.enum(INTENTS),
  direction: z.enum(['find_buyers', 'find_suppliers']).nullable(),
  quantity: z.number().positive().max(1e9).nullable(),
  unit: z.enum(['kg', 't', 'L', 'm3', 'adet', 'm', 'm2']).nullable(),
  materialText: z.string().max(80).nullable(),
  days: z.number().int().min(1).max(31).nullable(),
});
export type Intent = z.infer<typeof intentSchema>;

export const fold = (v: string) =>
  v.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c]!);

const UNITS: [RegExp, NonNullable<Intent['unit']>][] = [
  [/^(kg|kilo|kilogram)$/, 'kg'], [/^(t|ton)$/, 't'], [/^(l|lt|litre)$/, 'L'], [/^(m3|metrekup)$/, 'm3'], [/^(m2|metrekare)$/, 'm2'], [/^(m|metre)$/, 'm'], [/^(adet|tane)$/, 'adet'],
];
export function parseQuantity(text: string): { quantity: number | null; unit: Intent['unit'] } {
  const m = fold(text).match(/(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)\s*(kilogram|kilo|kg|ton|t|litre|lt|l|metrekup|m3|metrekare|m2|metre|m|adet|tane)(?![a-z0-9])/);
  if (!m) return { quantity: null, unit: null };
  const raw = /^\d{1,3}(\.\d{3})+/.test(m[1]!) ? m[1]!.replace(/\./g, '') : m[1]!;
  const value = Number(raw.replace(',', '.'));
  return value > 0 ? { quantity: value, unit: UNITS.find(([r]) => r.test(m[2]!))![1] } : { quantity: null, unit: null };
}

const STOP = new Set(('icin uygun alici alicilari alicilar goster bul bana bir ve ile var olan elimde fazla ihtiyac ihtiyacim tedarikci tedarikcileri satmak satilik satis istiyorum '
  + 'ariyorum lazim kim kimler hangi firma firmalar firmalari firmalarin kaynak kaynagi malzeme malzemesi kullanan ureten alan satan potansiyel eslesme eslesmeleri eslestir almak alim olabilecek bolgedeki bolge '
  + 'tum icinde lutfen listele nerede kadar yakin en deposu atik atigi atiklari kg kilo ton litre adet metre tane').split(' '));

/** Metinde geçen malzemeyi ad belirteçlerine göre bulur; eşitlikte kısa (genel) ad öne geçer. */
export function findMaterials<T extends { id: string; name: string }>(text: string, materials: T[]): T[] {
  const words = fold(text).split(/[^a-z0-9]+/).filter((w) => w.length >= 2 && !STOP.has(w) && !/^\d+$/.test(w));
  if (!words.length) return [];
  const hit = (token: string) => words.some((w) => w === token || (token.length >= 4 && w.startsWith(token)) || (w.length >= 5 && token.startsWith(w)));
  const found = materials
    .map((m) => ({ m, tokens: fold(m.name).split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && t !== 've' && t !== 'demo' && !STOP.has(t)) }))
    .map(({ m, tokens }) => ({ m, hits: tokens.filter(hit).length, size: tokens.length, first: tokens[0] !== undefined && hit(tokens[0]) }))
    .filter((x) => x.hits > 0 && (x.first || x.hits === x.size))
    .sort((a, b) => b.hits - a.hits || a.size - b.size || a.m.name.localeCompare(b.m.name, 'tr'));
  // Çok sözcüklü ad tam yazıldıysa yalnız onu ara: "alüminyum talaş" sorusu "alüminyum levha" sonucuna kaymasın.
  const best = found[0];
  return (best && best.size > 1 && best.hits === best.size ? found.filter((x) => x.hits === best.hits) : found).map((x) => x.m);
}

/** Kesin eşleşme yoksa seçenek olarak sunulacak, adında aranan sözcük geçen malzemeler. */
export function similarMaterials(text: string, names: string[]): string[] {
  const words = fold(text).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w));
  return names
    .map((name) => ({ name, hits: words.filter((w) => fold(name).split(/[^a-z0-9]+/).some((t) => t.startsWith(w) || (t.length >= 4 && w.startsWith(t)))).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.name.length - b.name.length || a.name.localeCompare(b.name, 'tr'))
    .slice(0, 4)
    .map((x) => x.name);
}

export function detectIntent(text: string, hasMaterial: boolean): Intent {
  const t = fold(text);
  const q = parseQuantity(text);
  const days = t.match(/(\d{1,2})\s*gun/)?.[1];
  const make = (intent: Intent['intent'], extra: Partial<Intent> = {}): Intent => ({ intent, direction: null, ...q, materialText: null, days: days ? Math.min(31, Math.max(1, Number(days))) : null, ...extra });
  if (/enerji|elektrik|kwh|tuketim|tepe yuk|sayac/.test(t)) return make('energy_analysis');
  const suppliers = /tedarik|ihtiyac|ariyorum|lazim|satin al|nereden|ureten|satan/.test(t);
  const buyers = /alici|satmak|satilik|fazla|elimde|degerlendir|kullanan|kim alir/.test(t);
  if (/teklif|sevkiyat|lojistik|anlasma|tasima|nakliye/.test(t) && !hasMaterial) return make('operations');
  if (hasMaterial) return make('resource_match', { direction: suppliers && !buyers ? 'find_suppliers' : 'find_buyers' });
  if (/kaynak|malzeme|esles|simbiyoz/.test(t)) return make('resource_match', { direction: suppliers && !buyers ? 'find_suppliers' : 'find_buyers' });
  if (/firma|sektor|sirket|\bag\b|ekosistem|tesis|kimler/.test(t)) return make('ecosystem_query');
  if (/genel|ana sayfa|ozet|durum/.test(t)) return make('overview');
  return make('unsupported');
}
