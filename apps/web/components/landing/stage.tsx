'use client';
import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import { CAST } from '@/lib/landing/content';
import { stage, type Pair } from '@/lib/landing/controller';
import type { CastKey, LandingScene, Picked } from '@/lib/landing/scene';

const KEYS = Object.keys(CAST) as CastKey[];
const useStage = () => useSyncExternalStore(stage.subscribe, stage.getState, () => 'waiting' as const);

/** Tuvalin yuvası: etiketler, üzerine gelince bilgi ve sürükleyerek döndürme. */
function Viewport({ slot, labels, poster, children }: { slot: 'story' | 'demo'; labels: CastKey[]; poster: string; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null); const chips = useRef(new Map<CastKey, HTMLElement>()); const shown = useRef(labels); const state = useStage(); const [tip, setTip] = useState<Picked | null>(null); const drag = useRef<{ x: number; moved: number } | null>(null); const queued = useRef(0);
  useEffect(() => { shown.current = labels; }, [labels]);
  useEffect(() => {
    const place = (scene: LandingScene) => {
      const taken: [number, number, number][] = []; const { w, h } = { w: root.current?.clientWidth ?? 0, h: root.current?.clientHeight ?? 0 };
      for (const k of KEYS) { const el = chips.current.get(k); if (!el) continue; const p = scene.project(k); const half = el.offsetWidth / 2; let show = shown.current.includes(k) && p.show && p.y > 110 && p.y < h - 20 && p.x > half && p.x < w - half; if (show && taken.some(([x, y, o]) => Math.abs(x - p.x) < o + half + 6 && Math.abs(y - p.y) < 34)) show = false; if (show) taken.push([p.x, p.y, half]); el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`; el.dataset.on = String(show); }
    };
    return stage.register(slot, { el: root.current!, onFrame: place });
  }, [slot]);
  const local = (e: PointerEvent) => { const r = root.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  const look = (e: PointerEvent) => { const [x, y] = local(e); cancelAnimationFrame(queued.current); queued.current = requestAnimationFrame(() => { const hit = stage.pick(x, y); stage.hover(hit?.id ?? null); setTip(hit && { ...hit, x: Math.max(8, Math.min(x + 16, (root.current?.clientWidth ?? 400) - 260)), y: Math.max(80, Math.min(y - 20, (root.current?.clientHeight ?? 600) - 130)) }); }); };
  const clear = () => { cancelAnimationFrame(queued.current); stage.hover(null); setTip(null); drag.current = null; };
  const role = tip?.cast && CAST[tip.cast];
  return (
    <div ref={root} className="lp-view" data-stage={state} data-slot={slot}
      onPointerDown={(e) => { drag.current = { x: e.clientX, moved: 0 }; }} onPointerUp={(e) => { if ((drag.current?.moved ?? 0) < 6) look(e); drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onPointerLeave={clear}
      onPointerMove={(e) => { if (drag.current && e.buttons) { const dx = e.clientX - drag.current.x; drag.current.x = e.clientX; drag.current.moved += Math.abs(dx); if (drag.current.moved > 6) { stage.turn(dx * 3); setTip(null); } } else if (e.pointerType === 'mouse') look(e); }}>
      {state !== 'ready' && <Image src={poster} alt="" fill unoptimized priority={slot === 'story'} className="lp-poster" />}
      <div className="lp-chips" aria-hidden>{KEYS.map((k) => <span key={k} ref={(el) => { if (el) chips.current.set(k, el); else chips.current.delete(k); }} className="lp-chip" data-on="false">{CAST[k].name}</span>)}</div>
      {tip && <div className="lp-tip" style={{ left: tip.x, top: tip.y }}>
        {role ? <><strong>{role.name}</strong><span>Verebildiği: {role.gives}</span><span>Aradığı: {role.needs}</span><em>Kurgusal tesis</em></> : <><strong>Firma bağlanmamış bina</strong><span>Taban alanı yaklaşık {new Intl.NumberFormat('tr-TR').format(Math.round(tip.area / 10) * 10)} m²</span><em>Yükseklik ve çatı temsilidir</em></>}
      </div>}
      {children}
    </div>
  );
}

const IDLE: CastKey[] = ['juice', 'alu', 'cnc', 'wood', 'pack'], NONE: CastKey[] = [];
const LABELS: Record<number, CastKey[]> = { 0: ['juice', 'alu', 'feed', 'foundry'], 1: IDLE, 3: ['alu', 'cnc', 'foundry'] };
export function Story({ hero, chart, end }: { hero: ReactNode; chart: ReactNode; end: ReactNode }) {
  const track = useRef<HTMLDivElement>(null); const [scene, setScene] = useState(0); const [pair, setPair] = useState<Pair>('pomace');
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0; const steps = [...track.current!.querySelectorAll<HTMLElement>('[data-step]')]; const mid = innerHeight / 2; const wide = innerWidth >= 1000;
      // Dar ekranda panel altta durur: sahne, panelin tamamı göründüğü anda ortalanır.
      const at = steps.map((s, i) => { const r = s.getBoundingClientRect(); return wide || !i ? r.top + r.height / 2 : s.firstElementChild!.getBoundingClientRect().bottom + 52 - mid; });
      let p = 0; if (at[0]! >= mid) p = 0; else if (at.at(-1)! <= mid) p = at.length - 1; else { const i = at.findIndex((y, k) => y <= mid && at[k + 1]! > mid); p = i + (mid - at[i]!) / (at[i + 1]! - at[i]!); }
      stage.setStory(p, pair); setScene(Math.round(p));
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(read); };
    read(); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); return () => { cancelAnimationFrame(raf); removeEventListener('scroll', ask); removeEventListener('resize', ask); };
  }, [pair]);
  const labels = scene === 2 ? (pair === 'pomace' ? (['juice', 'feed'] as CastKey[]) : (['alu', 'foundry'] as CastKey[])) : LABELS[scene] ?? NONE;
  return (
    <section className="lp-story" ref={track} aria-label="SİMBİYOZ'un hikâyesi">
      <div className="lp-sticky"><Viewport slot="story" labels={labels} poster={`/landing/poster-${scene}.webp`}>
        <p className="lp-note">Örnek senaryo, kurgusal tesisler. Bina tabanları ve yollar: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap katkıcıları</a></p>
      </Viewport></div>
      <div className="lp-steps">
        <div data-step className="lp-hero" id="basla">{hero}</div>
        <div data-step className="lp-step" id="hikaye"><div className="lp-sheet"><h2>Yan yana üretiyorlar, birbirlerini görmüyorlar.</h2><p>Bir tesisin attığı kırpık, birkaç sokak ötede ham madde olarak satın alınıyor. Tezgâhlar boş bekliyor, kamyonlar yarım yükle dönüyor. Kayıp, bilgi paylaşılmadığı için oluşuyor.</p><p className="lp-key"><i style={{ background: '#e8b15c' }} />Değerlendirilmeyen kaynağı olan örnek tesis</p></div></div>
        <div data-step className="lp-step"><div className="lp-sheet"><h2>SİMBİYOZ aradaki bağı bulur.</h2>
          <div className="lp-pair" role="group" aria-label="Örnek eşleşme"><button type="button" aria-pressed={pair === 'pomace'} onClick={() => setPair('pomace')}>Meyve posası</button><button type="button" aria-pressed={pair === 'alu'} onClick={() => setPair('alu')}>Alüminyum kırpık</button></div>
          {pair === 'pomace' ? <p>Meyve suyu tesisinin posası, kurutulup analiz edilirse yem üreticisinin girdisi olabilir. SİMBİYOZ önce gereken ön işlemi ve izni, sonra alıcıyı gösterir.</p> : <p>Doğrama atölyesinin alüminyum kırpığı, alaşımına göre ayrılıp temizlenirse dökümhanede yeniden ergitilebilir. Alaşım bilinmiyorsa eşleşme kesin sayılmaz.</p>}
          <p className="lp-key"><i style={{ background: '#0c6b48' }} />Veren<i style={{ background: '#12a06a' }} />Alabilecek tesis</p></div></div>
        <div data-step className="lp-step"><div className="lp-sheet"><h2>Malzeme yola çıkar, yükler birleşir.</h2><p>Aynı alıcıya giden iki yük tek araçta birleşir: iki yükleme, bir teslim. Kamyon, gerçek yol ağı üzerinde hesaplanmış rotayı izliyor.</p><p className="lp-key"><i style={{ background: '#12a06a' }} />Ortak rota</p></div></div>
        <div data-step className="lp-step"><div className="lp-sheet lp-sheet-w"><h2>Enerjinin nereye gittiği görünür olur.</h2><p>Renk koyulaştıkça örnek tüketim artar. Aşağıdaki tesiste gece üretim yok ama yük düşmüyor; tasarruf için bakılacak ilk yer orası. Güneş panelli çatılar da aynı haritada.</p>{chart}</div></div>
        <div data-step className="lp-step lp-step-end"><div className="lp-sheet">{end}</div></div>
      </div>
    </section>
  );
}
export function DemoView({ labels }: { labels: CastKey[] }) { return <Viewport slot="demo" labels={labels} poster="/landing/poster-demo.webp" />; }
