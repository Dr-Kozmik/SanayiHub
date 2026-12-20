import type { Listing } from './types';

/** Görünür ilanlardan yalnız keşif grubu; satın alma taahhüdü veya uyumluluk kararı değildir. */
export function purchaseCandidates(listings: Listing[]) {
  const groups = new Map<string, Listing[]>();
  for (const row of listings) {
    if (row.kind !== 'NEED' || row.status !== 'ACTIVE' || row.tradeType !== 'SALE' || row.resourceType === 'USED_EQUIPMENT') continue;
    if (Number(row.quantity) <= Number(row.reservedQuantity)) continue;
    const key = JSON.stringify([row.material.id, row.unit, row.origin]);
    const items = groups.get(key) ?? [];
    items.push(row);
    groups.set(key, items);
  }
  return [...groups.entries()].map(([key, items]) => ({ key, items, count: new Set(items.map(item => item.companyId)).size }))
    .filter(group => group.count >= 2).sort((a,b) => b.count - a.count || a.key.localeCompare(b.key));
}
