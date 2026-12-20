/**
 * Temsili yerleşim: konumu bilinmeyen firmalara görsel yer verir: önce isimsiz OSM binaları, yetmezse `fill` binaları.
 * Sonuç yalnız ekranda kullanılır; API'ye veya veritabanına yazılmaz ve gerçek konum sayılmaz.
 */
const score = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ (h >>> 13)) >>> 0; };

export function assignSlots(recordIds: string[], buildings: { id: string; s?: 1; k?: string }[], taken: ReadonlySet<string>): Map<string, string> {
  const pool = (fill: boolean) => new Set(buildings.filter((b) => b.s && !taken.has(b.id) && (b.k === 'fill') === fill).map((b) => b.id).sort());
  let free = pool(false); const spare = pool(true);
  const out = new Map<string, string>();
  for (const record of [...new Set(recordIds)].sort()) {
    if (!free.size) free = spare;
    let best = ''; let top = -1;
    for (const way of free) { const v = score(`${record}|${way}`); if (v > top) { top = v; best = way; } }
    if (!best) break; // yer kalmazsa firma listede kalır, yeni bina uydurulmaz
    free.delete(best); out.set(record, best);
  }
  return out;
}
