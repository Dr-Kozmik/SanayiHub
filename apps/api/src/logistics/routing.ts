import { distanceM, type Point } from '../common/geo.js';

export interface Load { compatibility?: string; id: string; kg: number; start: number; end: number; pickup: Point; dropoff: Point }
export interface Stop { loadId: string; type: 'pickup' | 'dropoff'; point: Point }
export interface Route { loadIds: string[]; totalKg: number; windowStart: number; windowEnd: number; stops: Stop[]; distanceM: number; separateDistanceM: number }

/** En yakın komşu; teslimat ancak kendi alımından sonra gelir. Mesafeler kuş uçuşudur. */
export function orderStops(loads: Load[]): { stops: Stop[]; distanceM: number } {
  const open: Stop[] = loads.map((l) => ({ loadId: l.id, type: 'pickup', point: l.pickup }));
  const stops: Stop[] = [];
  let total = 0;
  while (open.length) {
    const at = stops.at(-1)?.point;
    const next = at ? open.reduce((best, s) => (distanceM(at, s.point) < distanceM(at, best.point) ? s : best)) : open[0]!;
    if (at) total += distanceM(at, next.point);
    stops.push(next);
    open.splice(open.indexOf(next), 1);
    if (next.type === 'pickup') open.push({ loadId: next.loadId, type: 'dropoff', point: loads.find((l) => l.id === next.loadId)!.dropoff });
  }
  return { stops, distanceM: total };
}

/** Açgözlü gruplama: tüm yükler aynı anda araçta olabilir varsayımıyla kapasite ve ortak zaman penceresi korunur. */
export function groupLoads(loads: Load[], capacityKg: number): Route[] {
  const groups: { loads: Load[]; kg: number; start: number; end: number }[] = [];
  for (const l of [...loads].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id))) {
    if (l.kg > capacityKg) continue;
    const g = groups.find((x) => x.loads[0]?.compatibility === l.compatibility && x.kg + l.kg <= capacityKg && Math.max(x.start, l.start) < Math.min(x.end, l.end));
    if (g) { g.loads.push(l); g.kg += l.kg; g.start = Math.max(g.start, l.start); g.end = Math.min(g.end, l.end); }
    else groups.push({ loads: [l], kg: l.kg, start: l.start, end: l.end });
  }
  return groups.filter((g) => g.loads.length > 1).map((g) => ({
    loadIds: g.loads.map((l) => l.id), totalKg: g.kg, windowStart: g.start, windowEnd: g.end, ...orderStops(g.loads),
    separateDistanceM: g.loads.reduce((sum, l) => sum + distanceM(l.pickup, l.dropoff), 0),
  }));
}
export const quoteMinor = (c: { baseFeeMinor: number; perKmMinor: number }, meters: number) => c.baseFeeMinor + Math.round((c.perKmMinor * meters) / 1000);
