export const num = (v: string | number, digits = 3) => Number(v).toLocaleString('tr-TR', { maximumFractionDigits: digits });
export const money = (minor: number | null, currency: string) => (minor === null ? 'Fiyat belirtilmedi' : (minor / 100).toLocaleString('tr-TR', { style: 'currency', currency }));
export const total = (minor: number, quantity: string, currency: string) => money(Math.round(minor * Number(quantity)), currency);
export const date = (v: string | null) => (v ? new Date(v).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul' }) : null);
export const dateTime = (v: string) => new Date(v).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
export const distance = (m: number | null) => (m === null ? 'Mesafe bilinmiyor' : `${m >= 1000 ? `${num(m / 1000, 1)} km` : `${m} m`} kuş uçuşu`);
/** "95,50" → 9550; geçersizse null */
export function toMinor(v: string): number | null {
  const s = v.trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : null;
}
export const LEGAL = { PRODUCT: 'Ürün', BY_PRODUCT: 'Yan ürün', WASTE: 'Atık', UNKNOWN: 'Belirsiz' } as const;
export const FLOW: Record<string, string> = { ANA_HAMMADDE: 'Ana hammadde', YARDIMCI_MALZEME: 'Yardımcı malzeme', POTANSIYEL_IKINCIL_HAMMADDE: 'Olası ikincil hammadde', URUN: 'Ürün', YAN_URUN: 'Yan ürün', ATIK: 'Atık' };
export const OFFER = { PENDING: 'Bekliyor', ACCEPTED: 'Kabul edildi', REJECTED: 'Reddedildi', WITHDRAWN: 'Geri çekildi' } as const;
export const SHIPMENT = { PLANNED: 'Planlandı', CONFIRMED: 'Taşıyıcı onaylandı', PICKED_UP: 'Yolda', DELIVERED: 'Teslim edildi', CANCELLED: 'İptal' } as const;
