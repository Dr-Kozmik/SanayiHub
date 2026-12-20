import { tool, empty, byId, fact } from './shared.js';
export const operationTools = [
  ...['get_my_offers', 'get_my_agreements', 'get_pending_operations'].map((name) =>
    tool(name, empty, async (s) => {
      if (s.actor.companyZoneId !== s.zoneId) return [];
      const rows = await s.services.deals.list(s.actor);
      return rows
        .filter((r) =>
          name === 'get_my_agreements' ? !!r.agreement : name === 'get_pending_operations' ? r.status === 'PENDING' : true,
        )
        .slice(0, 10)
        .map((r) =>
          fact(
            r.listing.title,
            name === 'get_my_agreements' ? r.agreement!.status : r.status + ' · ' + r.quantity + ' ' + r.unit,
            'offers/' + r.id,
            r.listing.origin,
          ),
        );
    }),
  ),
  tool(
    'prepare_offer_draft',
    byId,
    async (s, { id }) => {
      if (!s.actor.isCompanyAdmin || s.actor.companyZoneId !== s.zoneId) return [];
      const l = await s.services.market.listing(s.actor, id);
      if (l.company.zoneId !== s.zoneId || l.isOwn || l.status !== 'ACTIVE' || l.quantity.lte(l.reservedQuantity)) return [];
      return [
        {
          type: 'draft',
          title: 'Teklif taslağı · ' + l.title,
          companyId: l.companyId,
          listingId: id,
          origin: l.origin,
          detail: 'Miktar (' + l.unit + ') ve birim fiyat (' + l.currency + ') bekleniyor. Gönderilmedi.',
          source: 'listings/' + id,
          action: 'PREPARE_DRAFT',
        },
      ];
    },
    'Etkin ilan id ile yalnız teklif taslağı',
  ),
];
