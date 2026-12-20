import { mappedPoint } from '../../directory/location.js';
import { visibleCompanies } from '../../auth/actor.js';
import { tool, company, byId, empty, companyCard } from './shared.js';
import type { Card } from '../response.schema.js';
export const mapTools = [
  tool('get_company_location', byId, async (s, { id }) => {
    const c = await company(s, id);
    if (!c) return [];
    return c.facilities
      .flatMap((f): Card[] =>
        f.lat === null || f.lon === null || (c.origin !== 'DEMO' && !mappedPoint(f))
          ? []
          : [
              {
                ...companyCard(c),
                type: 'map',
                latitude: f.lat,
                longitude: f.lon,
                detail: f.lat + ', ' + f.lon,
                source: f.geoSource ?? 'facilities/' + f.id,
                action: 'FOCUS_MAP',
              },
            ],
      )
      .slice(0, 5);
  }),
  tool('get_zone_map_entities', empty, async ({ services, actor, zoneId }) => {
    const map = await services.directory.map(actor, zoneId);
    return map.facilities.features
      .slice(0, 10)
      .flatMap(({ properties: p }): Card[] =>
        p.lat === null || p.lon === null
          ? []
          : [
              {
                type: 'map',
                title: p.name,
                companyId: p.companyId,
                origin: p.origin,
                latitude: p.lat,
                longitude: p.lon,
                detail: p.lat + ', ' + p.lon,
                source: p.geoSource ?? 'zones/' + zoneId + '/map',
                action: 'FOCUS_MAP',
              },
            ],
      );
  }),
  tool('get_related_company_ids', byId, async (s, { id }) => {
    const c = await company(s, id);
    if (!c) return [];
    const ids = new Set(c.relations.map((r) => (r.giverId === id ? r.receiverId : r.giverId)));
    return (
      await s.services.db.company.findMany({
        where: { AND: [visibleCompanies(s.actor), { zoneId: s.zoneId, id: { in: [...ids] } }] },
        take: 10,
      })
    ).map((x) => ({ ...companyCard(x), detail: 'Araştırma adayı' }));
  }),
];
