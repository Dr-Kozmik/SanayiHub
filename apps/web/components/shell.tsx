'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { api, useApi } from '@/lib/api';
import { Icon, type IconName } from './icons';
import { useSession } from './session';

const MAIN: [string, string, IconName][] = [['/app', 'Ana Sayfa', 'home'], ['/app/firmalar', 'Firma Ağı', 'network'], ['/app/pazar', 'Kaynak Pazarı', 'layers'], ['/app/operasyonlar', 'Operasyonlar', 'truck'], ['/app/analitik', 'Analitik', 'chart']];
export const Logo = ({ light }: { light?: boolean }) => <span className={`flex items-center gap-2.5 text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}><span className="text-coral"><Icon name="network" size={28} /></span>SİMBİYOZ</span>;

export function useLogout() {
  const router = useRouter();
  return async () => { await api('/auth/logout', { method: 'POST' }); router.replace('/login'); };
}
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { me, zones, zone, setZone, isManager } = useSession();
  const { data: notifications } = useApi<{ unread: number }>(`/notifications#${path}`);
  const active = (href: string) => (href === '/app' ? path === '/app' : path.startsWith(href) || (href==='/app/firmalar' && path==='/app/simbiyoz'));
  const item = ([href, label, icon]: [string, string, IconName], badge = 0) => (
    <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${active(href) ? 'bg-white text-ink' : 'text-slate-200 hover:bg-white/10'}`}>
      <span className={active(href) ? 'text-coral' : ''}><Icon name={icon} /></span>{label}{badge > 0 && <span className="ml-auto rounded-full bg-coral px-2 text-xs font-bold leading-5 text-white">{badge}<span className="sr-only"> okunmamış</span></span>}
    </Link>
  );
  const logout = useLogout();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-ink px-3 py-5 lg:flex">
        <Link href="/app" className="mb-7 px-3"><Logo light /></Link>
        <nav aria-label="Ana menü" className="space-y-1">{MAIN.map((m) => item(m))}</nav>
        <nav aria-label="Hesap" className="mt-auto space-y-1 border-t border-white/15 pt-3">
          {isManager && item(['/app/yonetim', 'Yönetim', 'shield'])}
          {item(['/app/mesajlar', 'Mesajlar', 'chat'], notifications?.unread)}
          {item(['/app/ayarlar', 'Ayarlar', 'gear'])}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="flex min-h-16 items-center justify-between gap-3 bg-white px-4 sm:px-6">
          <Link href="/app" aria-label="SİMBİYOZ ana sayfa" className="text-primary lg:hidden"><Icon name="network" size={28} /></Link>
          <p className="hidden truncate text-sm text-muted lg:block">{me.company?.name ?? me.name}{me.company?.status === 'PENDING' && ' · onay bekliyor'}</p>
          <div className="flex min-w-0 items-center gap-2">
            <label className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-white pl-3 text-muted"><Icon name="pin" size={18} /><span className="sr-only">Bölge</span>
              <select value={zone.id} onChange={(e) => setZone(e.target.value)} className="min-h-10 min-w-0 max-w-40 truncate rounded-lg bg-transparent pr-2 text-sm font-medium text-ink sm:max-w-none">{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select>
            </label>
            <Link href="/app/mesajlar" aria-label={`Mesajlar${notifications?.unread ? `, ${notifications.unread} okunmamış` : ''}`} className="relative grid size-10 shrink-0 place-items-center rounded-lg text-muted lg:hidden"><Icon name="chat" />{!!notifications?.unread && <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-primary" />}</Link>
            <Link href="/app/ayarlar" aria-label="Ayarlar" className="grid size-10 shrink-0 place-items-center rounded-lg text-muted lg:hidden"><Icon name="gear" /></Link>
            <button type="button" onClick={logout} className="hidden min-h-10 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-muted hover:bg-white lg:block">Çıkış</button>
          </div>
        </header>
        <main className={`min-w-0 flex-1 ${path === '/app' ? '' : 'px-4 pb-6 pt-2 sm:px-6'}`}>{children}</main>
      </div>
      <nav aria-label="Mobil menü" className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-line bg-white lg:hidden">
        {(isManager ? [...MAIN, ['/app/yonetim', 'Yönetim', 'shield'] as (typeof MAIN)[number]] : MAIN).map(([href, label, icon]) => (
          <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${active(href) ? 'text-primary' : 'text-muted'}`}><Icon name={icon} />{label.split(' ')[0] === 'Ana' ? 'Ana Sayfa' : label.split(' ')[0]}</Link>
        ))}
      </nav>
    </div>
  );
}
