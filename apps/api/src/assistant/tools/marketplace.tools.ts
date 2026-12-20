import { tool, search, byId, empty, listingCard } from './shared.js';
export const marketplaceTools = [
  ...['search_listings', 'get_my_listings'].map((name, i) =>
    tool(name, search, async (s, q) => {
      if (i && s.actor.companyZoneId !== s.zoneId) return [];
      return (await s.services.market.listings(s.actor, { zoneId: s.zoneId, ...q, mine: !!i, page: 1, pageSize: 10 })).items.map(
        listingCard,
      );
    }),
  ),
  tool('get_listing_details', byId, async (s, q) => {
    const l = await s.services.market.listing(s.actor, q.id);
    return l.company.zoneId === s.zoneId ? [listingCard(l)] : [];
  }),
  tool('prepare_listing_draft', empty, async (s) => {
    const r = await s.services.rules.query(s.actor, { text: s.text, zoneId: s.zoneId });
    if (!('draft' in r) || !r.draft || s.actor.companyZoneId !== s.zoneId || !s.actor.isCompanyAdmin) return [];
    return [
      {
        type: 'draft',
        title: r.draft.title,
        detail: r.draft.quantity + ' ' + r.draft.unit + ' · Yayınlanmadı',
        source: 'materials/' + r.draft.materialId,
        action: 'PREPARE_DRAFT',
      },
    ];
  }),
];
