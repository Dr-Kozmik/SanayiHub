'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type ReactNode } from 'react';
import { api, useApi } from '@/lib/api';
import { Icon, type IconName } from './icons';
import { useSession } from './session';

type MenuItem = [string, string, IconName];
const MAIN: MenuItem[] = [
  ['/app', 'Ana Sayfa', 'home'],
  ['/app?panel=sim', 'SİM Asistan', 'spark'],
  ['/app/firmalar', 'Firmalar', 'network'],
];
const GROUPS: { title: string; items: MenuItem[] }[] = [
  { title: 'Ticaret', items: [
    ['/app/pazar', 'Kaynak Pazarı', 'layers'],
    ['/app/pazar?sekme=NEED', 'İhtiyaç ve Talepler', 'search'],
    ['/app/ortak-satin-alma', 'Ortak Satın Alma', 'layers'],
    ['/app/operasyonlar?sekme=kapasite', 'Makine ve Kapasite', 'gear'],
    ['/app/operasyonlar', 'Operasyonlar', 'truck'],
  ] },
  { title: 'Sürdürülebilirlik', items: [
    ['/app/analitik?sekme=enerji', 'Enerji Yönetimi', 'bolt'],
    ['/app/analitik?sekme=etki', 'Karbon ve Etki', 'chart'],
    ['/app/isi-su', 'Isı ve Su Simbiyozu', 'network'],
  ] },
];
const MOBILE: MenuItem[] = [
  MAIN[0]!, MAIN[2]!,
  MAIN[1]!, ['/app/pazar', 'Kaynak Pazarı', 'layers'],
];

export const Logo = ({ light }: { light?: boolean }) => (
  <span
    className={`flex items-center gap-2.5 text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}
  >
    <span className={light ? "text-emerald-300" : "text-primary"}>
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
  return <Suspense fallback={null}><ShellContent>{children}</ShellContent></Suspense>;
}

function ShellContent({ children }: { children: ReactNode }) {
  const path = usePathname();
  const params = useSearchParams();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { me, zones, zone, setZone, isManager } = useSession();
  const { data: notifications } = useApi<{ unread: number }>(`/notifications#${path}`);
  const active = (href: string) => {
    const [target, query] = href.split('?');
    if (target === '/app') return path === target && (query ? params.get('panel') === 'sim' : params.get('panel') !== 'sim');
    if (target === '/app/firmalar') return path === target || path.startsWith(target + '/');
    if (target === '/app/pazar') return (path === target || path.startsWith(target + '/')) && (query ? params.get('sekme') === 'NEED' : params.get('sekme') !== 'NEED');
    if (target === '/app/operasyonlar' || target === '/app/analitik') {
      if (path !== target && !path.startsWith(target + '/')) return false;
      const selected = params.get('sekme') ?? (target === '/app/operasyonlar' ? (me.specialty === 'LOGISTICS' ? 'lojistik' : 'teklif') : 'enerji');
      if (target === '/app/operasyonlar') return query ? selected === 'kapasite' : selected !== 'kapasite';
      return new URLSearchParams(query).get('sekme') === (selected === 'aylik' || selected === 'aktar' ? 'enerji' : selected);
    }
    return path === target || path.startsWith(target + '/');
  };
  const item = ([href, label, icon]: [string, string, IconName], badge = 0) => (
    <Link
      key={href}
      href={href}
      onClick={() => setMobileOpen(false)}
      aria-current={active(href) ? 'page' : undefined}
      className={`flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-xs font-semibold transition-colors ${active(href) ? 'bg-white text-ink' : 'text-slate-200 hover:bg-white/10'}`}
    >
      <span className={active(href) ? 'text-primary' : ''}>
        <Icon name={icon} />
      </span>
      {label}
      {badge > 0 && (
        <span className="ml-auto rounded-full bg-primary px-2 text-xs font-bold leading-5 text-white">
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
          ? 'min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]'
          : 'min-h-dvh lg:grid lg:grid-cols-[72px_minmax(0,1fr)]'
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
        className={`h-dvh min-h-0 flex-col bg-ink px-3 py-4 text-white ${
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

        <nav aria-label="Ana menü" className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {MAIN.map((m) => item(m))}
          {GROUPS.map((group) => (
            <details key={group.title} open className="border-t border-white/10 pt-1">
              <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-[11px] font-medium text-slate-400 [&::-webkit-details-marker]:hidden">
                {group.title}<span aria-hidden>⌄</span>
              </summary>
              {group.items.filter(([href]) => href !== '/app/analitik?sekme=etki' || !!me.companyId).map((m) => item(m))}
            </details>
          ))}
        </nav>

        <div className="shrink-0 space-y-2 border-t border-white/15 pt-3">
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
        <aside className="sticky top-0 hidden h-dvh min-h-0 flex-col items-center gap-3 bg-ink px-2 py-4 text-white lg:flex" aria-label="Dar menü">
          <Link href="/app" aria-label="SİMBİYOZ ana sayfa" title="SİMBİYOZ" className="grid size-11 place-items-center text-emerald-300"><Icon name="network" size={28}/></Link>
          <button type="button" aria-expanded={false} aria-controls="desktop-sidebar" aria-label="Kenar menüsünü aç" title="Menüyü aç" onClick={() => setSidebarOpen(true)} className="grid size-10 place-items-center rounded-lg text-slate-200 hover:bg-white/10"><Icon name="sidebar" size={18}/></button>
          <nav aria-label="Hızlı navigasyon" className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto">
            {[...MAIN, ...GROUPS.flatMap(g => g.items)].filter(([href]) => href !== '/app/analitik?sekme=etki' || !!me.companyId).map(([href,label,icon]) => <Link key={href} href={href} aria-label={label} title={label} aria-current={active(href) ? 'page' : undefined} className={`grid size-10 shrink-0 place-items-center rounded-lg ${active(href) ? 'bg-white text-primary' : 'text-slate-200 hover:bg-white/10'}`}><Icon name={icon} size={20}/></Link>)}
          </nav>
          <nav aria-label="Dar hesap menüsü" className="flex flex-col items-center gap-1 border-t border-white/15 pt-2">
            {isManager && <Link href="/app/yonetim" aria-label="Yönetim" title="Yönetim" className="grid size-10 place-items-center rounded-lg hover:bg-white/10"><Icon name="shield"/></Link>}
            <Link href="/app/mesajlar" aria-label="Mesajlar" title="Mesajlar" className="relative grid size-10 place-items-center rounded-lg hover:bg-white/10"><Icon name="chat"/>{unread > 0 && <span className="absolute right-1 top-1 size-2 rounded-full bg-emerald-300"/>}</Link>
            <Link href="/app/ayarlar" aria-label="Ayarlar" title="Ayarlar" className="grid size-10 place-items-center rounded-lg hover:bg-white/10"><Icon name="gear"/></Link>
            <button type="button" onClick={logout} aria-label="Çıkış" title="Çıkış" className="grid size-10 place-items-center rounded-lg hover:bg-white/10"><Icon name="back"/></button>
          </nav>
        </aside>
      )}

      <div
        className={`flex min-w-0 flex-col lg:pb-0 ${path === '/app/firmalar' ? 'h-dvh pb-[57px]' : 'min-h-dvh pb-20'}`}
      >
        <main
          className={`min-w-0 flex-1 ${
            path === '/app/firmalar'
              ? 'relative min-h-0 overflow-hidden bg-canvas'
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
        {MOBILE.map(([href, label, icon]) => (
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
            <span className="absolute right-3 top-2 size-2 rounded-full bg-primary" />
          )}
        </button>
      </nav>
    </div>
  );
}
