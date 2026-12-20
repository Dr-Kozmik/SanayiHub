import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import { SITE_URL } from '@/lib/site';
import './globals.css';
// Derlemede indirilir ve uygulamadan sunulur; ziyaretçi Google'a istek atmaz.
const manrope = Manrope({ subsets: ['latin', 'latin-ext'], variable: '--font-manrope' });
export const metadata: Metadata = { metadataBase: new URL(SITE_URL), title: { default: 'SİMBİYOZ', template: '%s · SİMBİYOZ' }, description: 'Endüstriyel simbiyoz ağı' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr" className={manrope.variable}><body>{children}</body></html>;
}
