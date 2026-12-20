import { z } from 'zod';
import { tool, byId, companyCard, company, empty, search, fact } from './shared.js';
export const directoryTools = [
  tool('search_companies', search, async ({ services, actor, zoneId }, q) =>
    (await services.directory.companies(actor, { ...q, zoneId, page: 1, pageSize: 10 })).items.map(companyCard),
  ),
  tool('get_company_profile', byId, async (s, { id }) => {
    const c = await company(s, id);
    return c ? [{ ...companyCard(c), detail: c.activityType ?? c.sector ?? 'Faaliyet belirtilmedi' }] : [];
  }),
  tool('get_company_material_flows', byId, async (s, { id }) => {
    const c = await company(s, id);
    return (
      c?.flows
        .slice(0, 10)
        .map((f) =>
          fact(
            f.material.name,
            [f.direction, f.form, f.evidence, f.scope].filter(Boolean).join(' · '),
            f.sourceUrl ?? 'flows/' + f.id,
            f.origin,
          ),
        ) ?? []
    );
  }),
  tool('get_zone_statistics', empty, async ({ actor, zoneId, services }) =>
    (await services.directory.sectors(actor, zoneId))
      .slice(0, 10)
      .map((x) => fact(x.sector, x.count + ' görünür firma', 'zones/' + zoneId + '/sectors')),
  ),
  tool('compare_companies', z.strictObject({ ids: z.array(z.uuid()).min(2).max(5) }), async (s, { ids }) => {
    const rows = await Promise.all(ids.map((id) => company(s, id)));
    return rows.flatMap((c) => (c ? [companyCard(c)] : []));
  }),
];
