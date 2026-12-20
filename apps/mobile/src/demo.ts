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
  const rows = [supply, need];
  const firms = [company, buyer].map((f) => ({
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
    const q = new URLSearchParams(query);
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
    throw Error('Demoda kullanılamıyor');
  };
}
