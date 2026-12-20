import { availableCapacity } from '../../capacity/availability.js';
import { tool, empty, byId, fact, type Scope } from './shared.js';
async function capacity(s: Scope, id?: string, mine = false) {
  const rows = await availableCapacity(s.services.db, s.actor, s.zoneId);
  return rows
    .filter((c) => !id || c.id === id)
    .flatMap((c) => {
      const src = 'capacity/' + c.id;
      if (mine)
        return c.reservations
          .filter((r) => r.isOwn || c.isOwn)
          .map((r) => fact(c.title, r.status + ' · ' + r.startAt.toISOString(), src, c.origin));
      return [
        {
          ...fact(
            c.title,
            c.company.name + ' · ' + c.opensAt.toISOString() +
              ' – ' +
              c.closesAt.toISOString() +
              ' · Onaylı dolu aralıklar: ' +
              c.reservations
                .filter((r) => r.status === 'APPROVED')
                .map((r) => r.startAt.toISOString() + ' – ' + r.endAt.toISOString())
                .join(', ')
                .slice(0, 900),
            src,
            c.origin,
          ),
          metrics: [{label:'Onaylı rezervasyon',value:c.reservations.filter(r=>r.status==='APPROVED').length,unit:'adet'},{label:'Saatlik ücret',value:c.hourlyPriceMinor===null?null:c.hourlyPriceMinor/100,unit:c.currency+'/saat'}],
          id: c.id,
          companyId: c.company.id,
          action: 'FOCUS_MAP' as const,
        },
      ];
    })
    .slice(0, 10);
}
export const capacityTools = [
  tool('prepare_reservation_draft', byId, async (s, { id }) => {
    if (!s.actor.companyId || s.actor.companyZoneId !== s.zoneId) return [];
    const row = (await availableCapacity(s.services.db, s.actor, s.zoneId)).find((c) => c.id === id && !c.isOwn);
    if (!row) return [];
    return [
      {
        type: 'draft',
        id: row.id,
        title: row.title,
        detail:
          'Rezervasyon taslağı · ' +
          row.opensAt.toISOString() +
          ' – ' +
          row.closesAt.toISOString() +
          ' aralığında başlangıç ve süre gerekli. Yer ayrılmadı.',
        origin: row.origin,
        source: 'capacity/' + row.id,
      },
    ];
  }),
  tool('search_available_capacity', empty, (s) => capacity(s)),
  tool('get_capacity_availability', byId, (s, q) => capacity(s, q.id)),
  tool('get_my_reservations', empty, (s) => capacity(s, undefined, true)),
];
