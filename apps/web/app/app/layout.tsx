import type { Metadata } from 'next';
import { SessionProvider } from '@/components/session';
import { Shell } from '@/components/shell';
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider><Shell>{children}</Shell></SessionProvider>;
}
