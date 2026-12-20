import { readFileSync } from 'node:fs';

/** Konum durumu. Adres adayları hiçbir zaman bina sayılmaz (docs/design/lowpoly-map-v2.md §3). */
export type LocationStatus = 'mapped_footprint' | 'address_point_candidate' | 'address_only' | 'unknown' | 'demo';
export interface AddressCandidate { recordId: string; status: 'address_point_candidate' | 'address_only'; officialAddress: string; officialSource: string; evidence: string }

const FILE = new URL('../../../../data/normalized/aosb_konum_adaylari.json', import.meta.url);
/** Üçüncü taraf noktaların kullanım izni doğrulanmadığından yalnız adres ve kaynağı okunur, koordinat dışarı verilmez. */
export function readCandidates(file: URL = FILE): Map<string, AddressCandidate[]> {
  const { candidates } = JSON.parse(readFileSync(file, 'utf8')) as { candidates: AddressCandidate[] };
  const out = new Map<string, AddressCandidate[]>();
  for (const c of candidates) out.set(c.recordId, [...(out.get(c.recordId) ?? []), { recordId: c.recordId, status: c.status, officialAddress: c.officialAddress, officialSource: c.officialSource, evidence: c.evidence }]);
  return out;
}
export function locationOf(company: { origin: string; hasFootprint: boolean }, candidates: AddressCandidate[] = []): LocationStatus {
  if (company.origin === 'DEMO') return 'demo';
  if (company.hasFootprint) return 'mapped_footprint';
  return candidates.find((c) => c.status === 'address_point_candidate')?.status ?? candidates[0]?.status ?? 'unknown';
}

/** A postal address or an unsourced point cannot anchor the map or a distance estimate. */
export function mappedPoint<T extends {lat:number|null;lon:number|null;geoSource:string|null;footprint:unknown}>(f:T): f is T & {lat:number;lon:number} {
  if (!f.geoSource?.trim() || f.lat === null || f.lon === null || !Number.isFinite(f.lat) || !Number.isFinite(f.lon) || Math.abs(f.lat)>90 || Math.abs(f.lon)>180) return false;
  const shape = f.footprint as {type?:unknown;coordinates?:unknown} | null;
  if (shape?.type !== 'Polygon' || !Array.isArray(shape.coordinates)) return false;
  const ring = shape.coordinates[0];
  if (!Array.isArray(ring) || ring.length < 4 || !ring.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90)) return false;
  return ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1];
}
