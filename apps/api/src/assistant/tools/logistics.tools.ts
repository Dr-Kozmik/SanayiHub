import { tool, byId, empty, fact, type Scope } from './shared.js';
async function shipments(s: Scope, id?: string) {
  if (s.zoneId !== s.actor.companyZoneId) return [];
  return (await s.services.logistics.list(s.actor))
    .filter((r) => !id || r.id === id)
    .slice(0, 10)
    .map((r) => ({
      ...fact(
        r.agreement.offer.listing.title,
        r.status + ' · ' + r.loadKg + ' kg',
        'shipments/' + r.id,
        r.agreement.offer.listing.origin,
      ),
      id: r.id,
      action: 'SHOW_SHIPMENTS' as const,
    }));
}
export const logisticsTools = [
  tool('get_my_shipments', empty, (s) => shipments(s)),
  tool('get_shipment_details', byId, (s, q) => shipments(s, q.id)),
  ...['get_transport_options', 'estimate_transport_cost'].map((name) =>
    tool(name, byId, async (s, q) => {
      if (!s.actor.companyId || s.actor.companyZoneId !== s.zoneId) return [];
      const r = await s.services.logistics.quotes(s.actor, q.id);
      return r.items
        .slice(0, 5)
        .map((c) =>
          fact(
            c.name,
            [c.fits ? 'Kapasite yeterli' : 'Kapasite yetersiz', c.quoteMinor + ' ' + c.currency + ' alt birim', r.note].join(' · '),
            'shipments/' + q.id + '/quotes',
            c.origin,
          ),
        );
    }),
  ),
];
