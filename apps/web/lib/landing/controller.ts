'use client';
import type { CastKey, DemoKey, LandingScene, Picked } from './scene';

export type StageState = 'waiting' | 'loading' | 'ready' | 'fallback';
export type Pair = 'pomace' | 'alu';
type Slot = 'story' | 'demo';
interface Host { el: HTMLElement; onFrame: (scene: LandingScene) => void }
/**
 * Tek tuval, iki yuva: tuval hikâye ile SİM denemesi arasında taşınır, ikinci WebGL bağlamı açılmaz.
 * Döngü yalnız görünür yuva varken ve sekme açıkken çalışır.
 */
class StageController {
  private canvas: HTMLCanvasElement | null = null; private scene: LandingScene | null = null; private hosts = new Map<Slot, Host>(); private ratio = new Map<Slot, number>(); private active: Slot | null = null;
  private raf = 0; private token = 0; private listeners = new Set<() => void>(); private slow = 0; private frames = 0; private before = 0; private dpr = 1; private lite = false; private box = { w: 0, h: 0 };
  private progress = 0; private pair: Pair = 'pomace'; private demoKey: DemoKey | null = null; private observer: IntersectionObserver | null = null; private resizer: ResizeObserver | null = null;
  state: StageState = 'waiting';
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getState = () => this.state;
  private set(state: StageState) { this.state = state; this.listeners.forEach((fn) => fn()); }

  register(slot: Slot, host: Host) {
    if (!this.hosts.size) { document.addEventListener('visibilitychange', this.wake); this.observer = new IntersectionObserver((list) => { for (const e of list) for (const [k, h] of this.hosts) if (h.el === e.target) this.ratio.set(k, e.isIntersecting ? e.intersectionRatio + 0.001 : 0); this.choose(); }, { threshold: [0, 0.1, 0.3, 0.6], rootMargin: '120px' }); this.resizer = new ResizeObserver(() => this.fit()); }
    this.hosts.set(slot, host); this.observer!.observe(host.el); this.resizer!.observe(host.el); void this.load();
    return () => { this.hosts.delete(slot); this.ratio.delete(slot); this.observer?.unobserve(host.el); this.resizer?.unobserve(host.el); if (this.active === slot) this.active = null; if (!this.hosts.size) this.stop(); };
  }
  private stop() { this.token++; cancelAnimationFrame(this.raf); this.raf = 0; document.removeEventListener('visibilitychange', this.wake); this.observer?.disconnect(); this.resizer?.disconnect(); this.scene?.dispose(); this.scene = null; this.canvas?.remove(); this.canvas = null; this.active = null; this.state = 'waiting'; }
  private async load() {
    if (this.state !== 'waiting') return; const token = ++this.token; const gone = () => token !== this.token; this.state = 'loading';
    // Metin ve düğmeler önce: sahne, sayfa yüklendikten sonraki boş anda indirilir.
    if (document.readyState !== 'complete') await new Promise((done) => window.addEventListener('load', done, { once: true }));
    await new Promise<void>((done) => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 1200 }) : setTimeout(done, 200))); if (gone()) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number }; if (nav.connection?.saveData || (nav.deviceMemory ?? 8) < 2) { this.set('fallback'); return; }
    const canvas = document.createElement('canvas'); this.lite = matchMedia('(max-width: 820px), (pointer: coarse)').matches || (nav.deviceMemory ?? 8) < 4; this.dpr = Math.min(devicePixelRatio, this.lite ? 1.5 : 1.75);
    try {
      const json = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
      const [{ createLandingScene }, data, models] = await Promise.all([import('./scene'), json('/landing/scene.json'), json('/lowpoly/models.json')]); if (gone()) return;
      const scene = await createLandingScene(canvas, data, models, { lite: this.lite, still: matchMedia('(prefers-reduced-motion: reduce)').matches }, gone); if (!scene || gone()) { return; }
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fail(); });
      this.canvas = canvas; this.scene = scene; canvas.setAttribute('aria-hidden', 'true'); this.choose(); this.apply(); this.set('ready');
    } catch { if (!gone()) this.set('fallback'); }
  }
  private fail() { cancelAnimationFrame(this.raf); this.raf = 0; this.scene?.dispose(); this.scene = null; this.canvas?.remove(); this.canvas = null; this.set('fallback'); }
  private choose() {
    const best = [...this.ratio].filter(([k, v]) => v > 0 && this.hosts.has(k)).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    if (best && best !== this.active && this.canvas) { this.active = best; this.hosts.get(best)!.el.prepend(this.canvas); this.box = { w: 0, h: 0 }; this.fit(); this.apply(); }
    this.wake();
  }
  private fit() { const el = this.active && this.hosts.get(this.active)?.el; if (!el || !this.scene) return; const [w, h] = [el.clientWidth, el.clientHeight]; if (w && h && (w !== this.box.w || h !== this.box.h)) { this.box = { w, h }; this.scene.resize(w, h, this.dpr); } this.wake(); }
  private apply() { if (this.active === 'demo') this.scene?.demo(this.demoKey); else if (this.active) this.scene?.story(this.progress, this.pair); this.wake(); }
  private wake = () => { if (!this.raf && this.scene && this.active && !document.hidden && (this.ratio.get(this.active) ?? 0) > 0) { this.before = 0; this.raf = requestAnimationFrame(this.loop); } };
  private loop = (time: number) => {
    this.raf = 0; const { scene, active } = this; if (!scene || !active || document.hidden || !(this.ratio.get(active) ?? 0)) return;
    const drew = scene.frame(time);
    if (drew) { this.hosts.get(active)?.onFrame(scene); this.adapt(time); this.raf = requestAnimationFrame(this.loop); } else { this.before = 0; this.hosts.get(active)?.onFrame(scene); }
  };
  /** Kare süresi uzarsa çözünürlük düşer; en düşükte bile akmıyorsa görsel sürüme geçilir. */
  private adapt(time: number) {
    if (this.before) { this.slow += Math.min(400, time - this.before); this.frames++; } this.before = time; if (this.frames < 40) return; const mean = this.slow / this.frames; this.slow = 0; this.frames = 0; if (this.canvas) this.canvas.dataset.ms = mean.toFixed(1);
    if (mean > 26 && this.dpr > 0.7) { this.dpr = Math.max(0.7, this.dpr * 0.75); this.box = { w: 0, h: 0 }; this.fit(); } else if (mean > 160 && !new URLSearchParams(location.search).has('3d')) this.fail(); // ?3d: yavaş cihazda da sahneyi açık tutar
  }
  setStory(progress: number, pair: Pair) { if (Math.abs(progress - this.progress) < 0.0005 && pair === this.pair) return; this.progress = progress; this.pair = pair; if (this.active === 'story') { this.scene?.story(progress, pair); this.wake(); } }
  setDemo(key: DemoKey | null) { this.demoKey = key; if (this.active === 'demo') { this.scene?.demo(key); this.wake(); } }
  turn(dx: number) { this.scene?.turn(dx); this.wake(); }
  pick(x: number, y: number): Picked | null { return this.scene?.pick(x, y) ?? null; }
  hover(id: string | null) { this.scene?.hover(id); this.wake(); }
  project(key: CastKey) { return this.scene?.project(key) ?? null; }
}
export const stage = new StageController();
