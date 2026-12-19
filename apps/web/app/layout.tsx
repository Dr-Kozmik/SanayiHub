import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'SanayiHub', description: 'Endüstriyel simbiyoz ağı' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr"><body>{children}</body></html>;
}
