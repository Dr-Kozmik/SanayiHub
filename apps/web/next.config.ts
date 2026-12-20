import type { NextConfig } from 'next';
/** Uygulama /app altına taşındı; eski bağlantılar (yer imi, bildirim) sorgu dizesiyle birlikte yönlenir. */
const MOVED = ['firmalar', 'pazar', 'operasyonlar', 'analitik', 'mesajlar', 'ayarlar', 'yonetim', 'simbiyoz'];
const config: NextConfig = {
  redirects: async () => [{ source: '/giris', destination: '/login', permanent: false }, ...MOVED.map((p) => ({ source: `/${p}/:path*`, destination: `/app/${p}/:path*`, permanent: false }))],
};
export default config;
