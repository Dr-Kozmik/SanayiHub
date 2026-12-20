import type { Client } from './api';
export const zone = { id: 'zone', name: 'Örnek Sanayi Bölgesi' };
export const company = { id: 'a', name: 'Örnek Atölye' };
export function fixture(): Client {
  return async (path, schema, body) => {
    if (path === '/zones') return schema.parse([zone]);
    if (path === '/auth/me')
      return schema.parse({
        userId: 'demo',
        name: 'Deniz',
        company,
        companyZoneId: zone.id,
      });
    throw Error('Demoda kullanılamıyor');
  };
}
