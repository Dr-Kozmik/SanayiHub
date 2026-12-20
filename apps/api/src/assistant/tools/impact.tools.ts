import { tool, empty, byId, fact, type Scope } from './shared.js';
async function estimates(s: Scope, id?: string) {
  if (s.zoneId !== s.actor.companyZoneId) return [];
  const r = await s.services.logistics.impact(s.actor);
  return r.items
    .filter((x) => !id || x.agreementId === id)
    .slice(0, 10)
    .map((x) =>
      ({...fact(
        x.agreement.offer.listing.title,
        x.massKg +
          ' kg · ' +
          (x.avoidedKgCo2e === null ? 'Emisyon faktörü yok' : x.avoidedKgCo2e + ' kg CO₂e tahmini · ' + x.factorVersion),
        x.factorSource ?? 'impact/' + x.agreementId,
        x.agreement.offer.listing.origin,
      ), metrics:[{label:'Teslim edilen kaynak',value:Number(x.massKg),unit:'kg'},{label:'Önlenen emisyon (tahmin)',value:x.avoidedKgCo2e===null?null:Number(x.avoidedKgCo2e),unit:'kg CO₂e'}]}),
    );
}
export const impactTools = [
  tool('get_impact_estimates', empty, (s) => estimates(s)),
  tool(
    'calculate_material_exchange_impact',
    byId,
    (s, q) => estimates(s, q.id),
    'Yalnız teslim edilen anlaşmanın kayıtlı etki hesabını getir',
  ),
];
