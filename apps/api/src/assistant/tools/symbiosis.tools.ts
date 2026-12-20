import { tool, byId, empty, search, fact, type Scope } from './shared.js';
import type { Card } from '../response.schema.js';
import type { RulesService } from '../rules.service.js';
export type Base = Awaited<ReturnType<RulesService['query']>>;
export function resourceCards(base: Base): Card[] {
  if (!('candidates' in base)) return [];
  const selling = 'direction' in base && base.direction === 'find_buyers';
  const cards = base.candidates
    .filter((c) => c.status !== 'REJECTED')
    .map((c): Card => ({
      type: 'match',
      title: c.companyName,
      companyId: c.companyId,
      listingId: c.listingId,
      origin: c.origin,
      detail: c.materialName + ' · ' + c.status + ' · ' + c.score + ' puan (olasılık değildir)',
      source: 'listings/' + c.listingId,
      action: 'OPEN_LISTING',
    }));
  if ('research' in base)
    for (const r of base.research ?? []) {
      const c = selling ? r.receiver : r.giver;
      cards.push({
        type: 'company',
        companyId: c.id,
        title: c.name,
        origin: 'RESEARCH',
        detail: [
          r.materialLabel,
          r.status,
          'Güncel talep doğrulanmadı',
          r.giverEvidence && 'Verici ' + r.giverEvidence,
          r.receiverEvidence && 'Alıcı ' + r.receiverEvidence,
          r.giverForm,
          r.receiverForm,
          r.intermediaryFacilityStatus,
        ]
          .filter(Boolean)
          .join(' · '),
        source: (selling ? r.receiverSourceUrl : r.giverSourceUrl) ?? 'research/' + r.externalId,
        action: 'OPEN_COMPANY',
      });
    }
  return cards.filter((c, i) => cards.findIndex((x) => x.companyId === c.companyId) === i).slice(0, 12);
}
async function match(s: Scope, id?: string) {
  if (s.zoneId !== s.actor.companyZoneId && !s.actor.isPlatformAdmin && !s.actor.managedZoneIds.includes(s.zoneId)) return [];
  const rows = await s.services.matching.list(s.actor, { zoneId: s.zoneId });
  return rows
    .filter((r) => !id || r.id === id)
    .slice(0, 8)
    .map((r) => fact(r.supply.title, r.status + ' · ' + JSON.stringify(r.checks).slice(0, 750), 'matches/' + r.id, r.supply.origin));
}
export const symbiosisTools = [
  tool('search_materials', search, async (s, q) =>
    (await s.services.market.materials(q.search ?? ''))
      .slice(0, 10)
      .map((m) => ({ ...fact(m.name, m.category, 'materials/' + m.id, m.origin), id: m.id })),
  ),
  ...['find_potential_buyers', 'find_potential_suppliers'].map((name, i) =>
    tool(name, search, async (s, q) => {
      const base = await s.services.rules.query(
        s.actor,
        { zoneId: s.zoneId, text: q.search ?? s.text },
        i ? 'find_suppliers' : 'find_buyers',
      );
      return resourceCards(base);
    }),
  ),
  tool('get_symbiosis_opportunities', empty, (s) => match(s)),
  ...['check_material_compatibility', 'explain_matching_result'].map((name) =>
    tool(name, byId, (s, q) => match(s, q.id), 'Yetkili eşleşme kimliği ile kayıtlı kural sonuçlarını incele'),
  ),
];
