'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { api, useApi } from '@/lib/api';
import { Icon, type IconName } from './icons';
import { useSession } from './session';

const MAIN: [string, string, IconName][] = [
  ['/app', 'Ana Sayfa', 'home'],
  ['/app/firmalar', 'Firma Ağı', 'network'],
  ['/app/pazar', 'Kaynak Pazarı', 'layers'],
  ['/app/operasyonlar', 'Operasyonlar', 'truck'],
  ['/app/analitik', 'Analitik', 'chart'],
];

export const Logo = ({ light }: { light?: boolean }) => (
  <span
    className={`flex items-center gap-2.5 text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}
  >
    <span className="text-coral">
      <Icon name="network" size={28} />
    </span>
    SİMBİYOZ
  </span>
);

export function useLogout() {
  const router = useRouter();
  return async () => {
    await api('/auth/logout', { method: 'POST' });
    router.replace('/login');
  };
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { me, zones, zone, setZone, isManager } = useSession();
  const { data: notifications } = useApi<{ unread: number }>(`/notifications#${path}`);
  const active = (href: string) =>
    href === '/app'
      ? path === '/app'
      : path.startsWith(href) || (href === '/app/firmalar' && path === '/app/simbiyoz');
  const item = ([href, label, icon]: [string, string, IconName], badge = 0) => (
    <Link
      key={href}
      href={href}
      onClick={() => setMobileOpen(false)}
      aria-current={active(href) ? 'page' : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors ${active(href) ? 'bg-white text-ink' : 'text-slate-200 hover:bg-white/10'}`}
    >
      <span className={active(href) ? 'text-coral' : ''}>
        <Icon name={icon} />
      </span>
      {label}
      {badge > 0 && (
        <span className="ml-auto rounded-full bg-coral px-2 text-xs font-bold leading-5 text-white">
          {badge}
          <span className="sr-only"> okunmamış</span>
        </span>
      )}
    </Link>
  );
  const logout = useLogout();
  const unread = notifications?.unread ?? 0;

  return (
    <div
      className={
        sidebarOpen
          ? 'min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]'
          : 'min-h-dvh'
      }
    >
      {mobileOpen && (
        <div
          aria-hidden
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-ink/50 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        id="desktop-sidebar"
        className={`h-dvh flex-col bg-ink px-3 py-4 text-white ${
          mobileOpen
            ? 'fixed inset-y-0 left-0 z-40 flex w-[264px] shadow-2xl'
            : 'hidden'
        } ${
          sidebarOpen
            ? 'lg:sticky lg:top-0 lg:z-auto lg:flex lg:w-auto lg:shadow-none'
            : 'lg:hidden'
        }`}
      >
        <div className="mb-4 flex items-center justify-between gap-2 px-2">
          <Link href="/app" onClick={() => setMobileOpen(false)}>
            <Logo light />
          </Link>
          <button
            type="button"
            aria-expanded={sidebarOpen}
            aria-controls="desktop-sidebar"
            aria-label="Kenar menüsünü kapat"
            title="Menüyü kapat"
            onClick={() => setSidebarOpen(false)}
            className="hidden size-9 shrink-0 place-items-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white lg:grid"
          >
            <Icon name="sidebar" size={18} />
          </button>
          <button
            type="button"
            aria-label="Menüyü kapat"
            onClick={() => setMobileOpen(false)}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <label className="mb-4 flex min-w-0 items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2.5 text-slate-300">
          <Icon name="pin" size={16} />
          <span className="sr-only">Bölge</span>
          <select
            value={zone.id}
            onChange={(e) => setZone(e.target.value)}
            className="min-h-9 w-full min-w-0 truncate bg-transparent text-xs font-medium text-white [color-scheme:dark] focus:outline-none"
          >
            {zones.map((z) => (
              <option key={z.id} value={z.id} className="bg-ink text-white">
                {z.name}
              </option>
            ))}
          </select>
        </label>

        <nav aria-label="Ana menü" className="space-y-1">
          {MAIN.map((m) => item(m))}
        </nav>

        <div className="mt-auto space-y-2 border-t border-white/15 pt-3">
          <div className="px-3 py-1">
            <p
              title={me.company?.name ?? me.name}
              className="truncate text-xs font-semibold text-white"
            >
              {me.company?.name ?? me.name}
            </p>
            {me.company?.status === 'PENDING' && (
              <p className="text-[11px] text-amber-300">Onay bekliyor</p>
            )}
          </div>
          <nav aria-label="Hesap" className="space-y-1">
            {isManager && item(['/app/yonetim', 'Yönetim', 'shield'])}
            {item(['/app/mesajlar', 'Mesajlar', 'chat'], unread)}
            {item(['/app/ayarlar', 'Ayarlar', 'gear'])}
          </nav>
          <button
            type="button"
            onClick={logout}
            className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Icon name="back" size={18} />
            Çıkış
          </button>
        </div>
      </aside>

      {!sidebarOpen && (
        <button
          type="button"
          aria-expanded={false}
          aria-controls="desktop-sidebar"
          aria-label="Kenar menüsünü aç"
          title="Menüyü aç"
          onClick={() => setSidebarOpen(true)}
          className="fixed left-0 top-1/2 z-30 hidden -translate-y-1/2 place-items-center rounded-r-xl border border-l-0 border-white/15 bg-ink px-2 py-3 text-white shadow-lg transition-colors hover:bg-ink/90 lg:grid"
        >
          <Icon name="sidebar" size={18} />
        </button>
      )}

      <div
        className={`flex min-w-0 flex-col lg:pb-0 ${path === '/app/firmalar' ? 'h-dvh pb-[57px]' : 'min-h-dvh pb-20'}`}
      >
        <main
          className={`min-w-0 flex-1 ${
            path === '/app/firmalar'
              ? 'relative min-h-0 overflow-hidden bg-[#f8f9fb]'
              : path === '/app'
                ? ''
                : 'px-4 py-5 sm:px-6 sm:py-6'
          }`}
        >
          {children}
        </main>
      </div>

      <nav
        aria-label="Mobil menü"
        className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-line bg-white lg:hidden"
      >
        {MAIN.map(([href, label, icon]) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? 'page' : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${active(href) ? 'text-primary' : 'text-muted'}`}
          >
            <Icon name={icon} />
            {label.split(' ')[0] === 'Ana' ? 'Ana Sayfa' : label.split(' ')[0]}
          </Link>
        ))}
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-label="Menü"
          onClick={() => setMobileOpen((o) => !o)}
          className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${mobileOpen ? 'text-primary' : 'text-muted'}`}
        >
          <Icon name="sidebar" />
          Menü
          {unread > 0 && (
            <span className="absolute right-3 top-2 size-2 rounded-full bg-coral" />
          )}
        </button>
      </nav>
    </div>
  );
}
