'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { LINKS } from '@/lib/landing/content';
import { Logo } from '../logo';

export const Brand = ({ light = false }: { light?: boolean }) => <span className="lp-brand"><Logo light={light} /></span>;
export function Nav() {
  const [open, setOpen] = useState(false); const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); toggle.current?.focus(); } }; const wide = matchMedia('(min-width: 1100px)'); const close = () => setOpen(false);
    document.addEventListener('keydown', key); wide.addEventListener('change', close); document.documentElement.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); wide.removeEventListener('change', close); document.documentElement.style.overflow = ''; };
  }, [open]);
  return (
    <header className="lp-nav" data-open={open}>
      <div className="lp-nav-in">
        <a href="#basla" aria-label="SİMBİO₂, sayfa başı" onClick={() => setOpen(false)}><Brand /></a>
        <nav aria-label="Sayfa bölümleri" className="lp-nav-links">{LINKS.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
        <div className="lp-nav-act"><Link href="/login" className="lp-link">Giriş Yap</Link><a href="#sim" className="lp-btn lp-btn-s">Demoyu İncele</a></div>
        <button ref={toggle} type="button" className="lp-burger" aria-expanded={open} aria-controls="mobil-menu" onClick={() => setOpen(!open)}><span className="sr-only">{open ? 'Menüyü kapat' : 'Menüyü aç'}</span><i /><i /></button>
      </div>
      <nav id="mobil-menu" aria-label="Mobil menü" className="lp-menu" hidden={!open}>
        {LINKS.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        <Link href="/login">Giriş Yap</Link><a href="#sim" className="lp-btn" onClick={() => setOpen(false)}>Demoyu İncele</a>
      </nav>
    </header>
  );
}
