import type { Client } from './api';
import { draft } from './models';
export const zone = { id: 'zone', name: 'Örnek Sanayi Bölgesi' };
export const company = { id: 'a', name: 'Örnek Atölye' };
export const buyer = { id: 'b', name: 'Örnek Döküm' };
export const material = { id: 'al', name: 'Alüminyum' };
export const supply = {
  id: 's',
  company,
  material,
  kind: 'SUPPLY',
  title: 'Alüminyum levha',
  quantity: '250',
  unit: 'kg',
  grade: '6061',
  origin: 'DEMO',
  tradeType: 'SALE',
  reservedQuantity: '0',
  status: 'ACTIVE',
};
export const need = {
  ...supply,
  id: 'n',
  company: buyer,
  kind: 'NEED',
  title: 'Levha ihtiyacı',
  quantity: '200',
};
export function fixture(): Client {
  const messages = [
    {
      companyId: buyer.id,
      id: '0',
      body: 'Levha kalitesini paylaşabilir misiniz?',
    },
  ];
  const offer = {
    id: 'offer',
    seller: company,
    buyer,
    listing: supply,
    unit: 'kg',
    quantity: '100',
    unitPriceMinor: 1250,
    currency: 'TRY',
    status: 'PENDING',
    myTurn: true,
    messages,
  };
  let read = false;
  const second = { id: 'c', name: 'Örnek Metal' };
  const other = {
    ...need,
    id: 'n2',
    company: second,
    quantity: '150',
    acceptedGrades: ['6061'],
  };
  const rows = [supply, need, other];
  const firms = [company, buyer, second].map((f) => ({
    ...f,
    status: 'DEMO',
    origin: 'DEMO',
    sector: 'Metal',
  }));
  return async (path, schema, body) => {
    if (path === '/zones') return schema.parse([zone]);
    if (path === '/auth/me')
      return schema.parse({
        userId: 'demo',
        name: 'Deniz',
        company,
        companyZoneId: zone.id,
      });
    const [route, query] = path.split('?');
    const q = new Map(
      (query ? query.split('&') : []).map((pair) => {
        const [key, value] = pair.split('=');
        return [key!, decodeURIComponent(value ?? '')];
      }),
    );
    const contains = (v: string) =>
      v
        .toLocaleLowerCase('tr')
        .includes((q.get('search') || '').toLocaleLowerCase('tr'));
    function page<T>(list: T[]) {
      const start = (Number(q.get('page') || 1) - 1) * 20;
      return schema.parse({
        items: list.slice(start, start + 20),
        total: list.length,
      });
    }
    if (route === '/companies')
      return page(firms.filter((f) => contains(f.name)));
    if (route === '/materials')
      return schema.parse([material].filter((m) => contains(m.name)));
    if (route === '/listings') {
      if (body) {
        const d = draft.parse(body);
        const row = {
          ...supply,
          ...d,
          grade: '',
          id: 'd' + rows.length,
          status: 'DRAFT',
        };
        rows.unshift(row);
        return schema.parse(row);
      }
      return page(
        rows.filter(
          (l) =>
            contains(l.title) &&
            (!q.get('kind') || q.get('kind') === l.kind) &&
            (q.get('mine')
              ? l.company.id === company.id
              : l.status === 'ACTIVE'),
        ),
      );
    }
    if (path.startsWith('/companies/'))
      return schema.parse(firms.find((f) => path.endsWith('/' + f.id)));
    if (path.startsWith('/listings/'))
      return schema.parse(rows.find((l) => path.endsWith('/' + l.id)));
    const match = {
      id: 'one',
      supply,
      need,
      status: 'NEEDS_REVIEW',
      score: 72,
      distanceM: null,
      rulesVersion: 'demo',
      checks: [
        {
          label: 'Kalite',
          status: 'review',
          detail: 'Alıcının kabul ettiği kalite doğrulanmadı.',
        },
      ],
    };
    const examples = [
      match,
      {
        ...match,
        id: 'two',
        need: other,
        status: 'ELIGIBLE',
        score: 84,
        checks: [
          {
            label: 'Kalite',
            status: 'pass',
            detail: 'Örnek alıcı 6061 kabul ediyor.',
          },
        ],
      },
    ];
    if (route === '/matches')
      return schema.parse(
        examples.filter(
          (r) =>
            !q.has('listingId') ||
            [supply.id, r.need.id].includes(q.get('listingId')!),
        ),
      );
    if (route === '/zones/zone/map')
      return schema.parse({
        facilities: {
          features: firms.map((f, i) => ({
            properties: {
              companyId: f.id,
              name: f.name,
              lat: [1, 0, 2][i],
              lon: i,
            },
          })),
        },
      });
    if (route === '/assistant/query') {
      const text = String((body as { text: string }).text).toLocaleLowerCase(
        'tr',
      );
      const energy = text.includes('enerji');
      return schema.parse({
        provider: 'Yerel örnek',
        intent: energy ? 'energy_analysis' : 'resource_match',
        summary: energy
          ? 'Örnek sayaç özetini açabilirsin.'
          : 'Sabit demo senaryosu · Alüminyum levha için iki örnek alıcı var. Birinin kalitesi kontrol edilmeli.',
        candidates: energy
          ? []
          : examples.map((r) => ({
              ...r,
              companyId: r.need.company.id,
              companyName: r.need.company.name,
              listingId: r.need.id,
              quantity: r.need.quantity,
              unit: r.need.unit,
              origin: 'DEMO',
            })),
      });
    }
    if (route === '/capacity') return schema.parse([
      {id:'demo-cnc',title:'CNC işleme tezgahı',kind:'CNC',description:'Yerel demo kapasitesi',company:buyer,origin:'DEMO',hourlyPriceMinor:65000,opensAt:new Date().toISOString(),closesAt:new Date(Date.now()+7*86400000).toISOString(),isOwn:false,reservations:[]}
    ]);
    if (route === '/symbiosis/opportunities') {
      const items = q.get('materialId') && q.get('materialId') !== material.id ? [] : [{id:'demo-relation',giver:company,receiver:buyer,material,status:'NEEDS_REVIEW',origin:'DEMO',rationale:'Örnek alüminyum akışı',toVerify:'Kalite ve miktar kontrolü',sourceUrl:null}].filter(r=>!q.get('companyId')||[r.giver.id,r.receiver.id].includes(q.get('companyId')!));
      return schema.parse({items,total:items.length});
    }
    if (route === '/offers') return schema.parse([offer]);
    if (route === '/offers/offer') return schema.parse(offer);
    if (route === '/offers/offer/messages') {
      const row = {
        id: String(messages.length),
        companyId: company.id,
        body: (body as { body: string }).body,
      };
      messages.push(row);
      return schema.parse(row);
    }
    if (route === '/notifications')
      return schema.parse({
        unread: read ? 0 : 1,
        items: [
          {
            id: '1',
            text: 'Örnek teklifinize yeni mesaj geldi.',
            readAt: read ? 'demo' : null,
          },
        ],
      });
    if (route === '/notifications/read') {
      read = true;
      return schema.parse({ ok: true });
    }
    if (route === '/shipments')
      return schema.parse([
        {
          id: 'sh',
          from: company,
          to: buyer,
          status: 'PLANNED',
          loadKg: '100',
          distanceM: null,
        },
      ]);
    if (route === '/impact')
      return schema.parse({
        deliveredKg: 0,
        avoidedKgCo2e: null,
        withoutFactor: 0,
      });
    if (route === '/energy/summary') {
      const days = Number(q.get('days'));
      return schema.parse({
        totalKwh: 125,
        daily: Array.from({ length: days }, (_, i) => ({
          date: 'Örnek gün ' + (i + 1),
          kwh: i === days - 1 ? 125 : null,
        })),
      });
    }
    throw Error('Demoda kullanılamıyor');
  };
}
