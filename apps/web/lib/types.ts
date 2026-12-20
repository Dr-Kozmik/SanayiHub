export type Origin = 'DEMO' | 'RESEARCH' | 'USER';
export type MatchStatus = 'ELIGIBLE' | 'NEEDS_REVIEW' | 'REJECTED';
export interface Ref { id: string; name: string }
export interface Me {
  publicDemo?: boolean;
  specialty?: 'ENERGY' | 'PROCUREMENT' | 'LOGISTICS' | null;
  userId: string; name: string; email: string; isPlatformAdmin: boolean; companyId: string | null; isCompanyAdmin: boolean; managedZoneIds: string[];
  company: { id: string; name: string; status: 'PENDING' | 'ACTIVE' | 'HIDDEN'; zoneId: string; origin: Origin } | null;
}
export interface Zone { id: string; name: string; slug: string; demoScene: string | null; companies: { origin: Origin; count: number }[] }
export interface Page<T> { total: number; page: number; pageSize: number; items: T[] }
export interface FacilityProps { facilityId: string; sceneId: string | null; companyId: string; name: string; sector: string | null; origin: Origin; height: number | null; lat: number; lon: number; geoSource: string | null }
export type LocationStatus = 'mapped_footprint' | 'address_point_candidate' | 'address_only' | 'unknown' | 'demo';
export interface MapCompany { id: string; recordId: string | null; name: string; sector: string | null; origin: Origin; location: LocationStatus; addresses: { address: string; source: string; note: string }[] }
export interface MapData {
  companies: MapCompany[];
  zone: { id: string; name: string; demoScene: string | null }; missingLocation: number;
  facilities: { type: 'FeatureCollection'; features: { type: 'Feature'; geometry: { type: 'Polygon'; coordinates: [number, number][][] }; properties: FacilityProps }[] };
  connections: { features: { geometry: { coordinates: [number, number][] }; properties: { matchId: string; sourceId: string; targetId: string; status: MatchStatus; material: string } }[] };
}
export interface Check { code: string; label: string; status: 'pass' | 'review' | 'fail'; detail: string }
export interface Component { code: string; label: string; points: number; max: number }
export interface Candidate {
  listingId: string; companyId: string; companyName: string; origin: Origin; title: string; materialName: string; quantity: string; unit: string;
  grade: string | null; acceptedGrades: string[]; distanceM: number | null; status: MatchStatus; score: number; checks: Check[]; components: Component[];
}
export interface Relation {
  giverMaterial?: Ref; receiverMaterial?: Ref | null; giverEvidence?: string | null; receiverEvidence?: string | null;
  giverForm?: string | null; receiverForm?: string | null; giverScope?: string | null; receiverScope?: string | null;
  giverFlowType?: string | null; receiverFlowType?: string | null; giverSourceUrl?: string | null; receiverSourceUrl?: string | null;
  intermediaryFacilityStatus?: string | null; distanceM?: number | null; origin?: 'RESEARCH' | 'FLOW';
  review?: string[]; economics?: string | null; impact?: string | null;
  id: string; giver: Ref; receiver: Ref; material: Ref; status: string; priority: string; preprocessing: string | null; rationale: string | null; toVerify: string | null; evidence: string; sourceUrl: string | null;
}
export interface Energy {
  days: number; from: string | null; to: string | null; companyCount: number; measuredCount: number; origins: Origin[]; totalKwh: number | null;
  daily: { date: string; kwh: number | null }[];
  perCompany: { companyId: string; name: string; kwh: number; peakKw: number; peakAt: string; coverage: number; offHoursShare: number | null; changePct: number | null; offHoursChangePct: number | null }[];
  anomalies: { companyId: string; name: string; type: string; detail: string }[];
  aggregate: { suppressed: boolean; minimum?: number; companies?: number; kwh?: number } | null;
}
export interface AssistantResult {
  conversationId: string; revision: number; providerState: 'local'|'disabled'|'deterministic'|'fallback'|'gemini';
  status: 'ok'|'missing_data'|'unsupported'|'draft'; message: string; sources: string[];
  cards: import('./assistant').Card[]; actions: import('./assistant').Action[];
  intent: string; provider: 'rules' | 'gemini'; query: string; zoneId: string;
  title: string; summary: string; suggestions: string[]; authorizedEntityIds: string[]; missingFields?: string[];
  candidates?: Candidate[]; research?: Relation[]; sourceCompanyId?: string | null; sourceListingId?: string | null; direction?: 'find_buyers' | 'find_suppliers'; quantity?: number | null; unit?: string; material?: Ref;
  draft?: { kind: 'SUPPLY' | 'NEED'; materialId: string; materialName: string; quantity: string; unit: string; title: string } | null;
  energy?: Energy; companies?: (Ref & { sector: string | null; origin: Origin })[]; total?: number; sector?: string | null; operations?: { turn: number; open: number; shipments: number };
}
export interface Listing {
  tradeType: 'SALE' | 'BARTER' | 'FREE'; resourceType: 'RAW_MATERIAL' | 'SURPLUS' | 'USED_EQUIPMENT' | null;
  barterTerms: string | null; lot: string | null; certificate: string | null; saved?: boolean;
  id: string; companyId: string; kind: 'SUPPLY' | 'NEED'; title: string; description: string | null; form: string | null; grade: string | null; acceptedGrades: string[];
  quantity: string; reservedQuantity: string; unit: string; unitPriceMinor: number | null; currency: string; availableFrom: string | null; availableUntil: string | null;
  legalClass: 'PRODUCT' | 'BY_PRODUCT' | 'WASTE' | 'UNKNOWN'; status: 'DRAFT' | 'ACTIVE' | 'CLOSED'; origin: Origin; createdAt: string;
  material: Ref & { category: string }; company: Ref & { zoneId: string }; isOwn?: boolean;
}
export interface Match {
  id: string; status: MatchStatus; score: number; checks: Check[]; components: Component[]; distanceM: number | null; feedback: { useful: boolean; reason: string | null } | null;
  supply: MatchSide; need: MatchSide;
}
export interface MatchSide { id: string; title: string; quantity: string; reservedQuantity: string; unit: string; companyId: string; company: Ref; material: Ref; origin: Origin }
export interface Offer {
  tradeType: Listing['tradeType']; barterTerms: string | null;
  id: string; sellerId: string; buyerId: string; seller: Ref; buyer: Ref; quantity: string; unit: string; unitPriceMinor: number; currency: string; version: number; myTurn: boolean; canDecide?: boolean;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN'; updatedAt: string; listing: { id: string; title: string; kind: string; legalClass: Listing['legalClass']; origin: Origin; material: Ref };
  agreement: { id: string; status: string; shipment: { id: string; status: string } | null } | null;
  revisions?: { barterTerms: string | null; id: string; version: number; byCompanyId: string; quantity: string; unitPriceMinor: number; createdAt: string }[];
  messages?: { id: string; companyId: string; body: string; createdAt: string }[];
}
export interface Shipment {
  vehicleMode: 'OWN' | 'CONTRACTED' | 'SHARED'; vehicleLabel: string | null; capacityKg: number | null;
  volumeM3: string | null; forklift: boolean | null; cargoClass: string | null; requirements: string | null; permitNote: string | null; quoteValidUntil: string | null;
  id: string; status: 'PLANNED' | 'CONFIRMED' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED'; loadKg: string; windowStart: string; windowEnd: string; distanceM: number | null; quoteMinor: number | null; currency: string;
  pickupProof: string | null; deliveryProof: string | null; carrier: { name: string; vehicle: string } | null; from: Ref; to: Ref; agreement: { offer: { id: string; sellerId: string; buyerId: string; listing: { title: string; origin: Origin } } };
}
export interface Company {
  id: string; name: string; sector: string | null; website: string | null; activityType: string | null; description: string | null; products: string[]; processes: string[]; duplicateNote: string | null; sourceUrl: string | null;
  origin: Origin; status: string; visibility: 'PUBLIC' | 'ZONE' | 'PRIVATE'; zone: Ref; canEdit: boolean; facilities: { id: string; lat: number | null; geoSource: string | null }[]; listings: Listing[]; relations: Relation[];
  flows: { id: string; direction: 'INPUT' | 'OUTPUT'; flowType: string; form: string | null; purity: string | null; quantity: string | null; unit: string | null; period: string | null; evidence: 'REPORTED' | 'INFERRED' | 'UNKNOWN'; scope: string | null; rationale: string | null; sourceUrl: string | null; origin: Origin; visibility: string; material: Ref & { category: string } }[];
}
