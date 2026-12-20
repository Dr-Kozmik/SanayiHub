'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { ExpressionSpecification, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LowPolyCity, Models, Scene } from '@/lib/lowpoly';
import { toLonLat, toMetres } from '@/lib/lowpoly-geo';
import type { MapData } from '@/lib/types';
import { Icon, type IconName } from './icons';

export type Role = 'source' | 'eligible' | 'review' | 'rejected' | 'low' | 'mid' | 'high' | 'nodata' | 'muted' | 'default';
export interface Link { id: string; from: string; to: string; review: boolean }
export interface MapView { roles: Record<string, Role>; fallback: Role; links: Link[]; focus: string[]; legend: [Role, string][] }
export const ROLE_COLOR: Record<Role, string> = {
  source: '#1556e8', eligible: '#27b6ff', review: '#ffb020', rejected: '#c98f95', low: '#ffd071', mid: '#ff8a3c', high: '#d12c25', nodata: '#b9c1ce', muted: '#d5dbe6', default: '#1556e8',
};
const PITCH = { pitch: 58, bearing: -62 };
const flat = { pitch: 0, bearing: 0 };
let assets: Promise<[Scene, Models]> | null = null;
/** Sahne dosyaları uygulamanın kendi sunucusundan gelir; dış harita servisi kullanılmaz. */
function loadAssets() {
  const get = async <T,>(f: string) => { const r = await fetch(`/lowpoly/${f}.json`); if (!r.ok) throw new Error('Harita verisi yüklenemedi'); return r.json() as Promise<T>; };
  assets ??= Promise.all([get<Scene>('aosb'), get<Models>('models')]).catch((e: unknown) => { assets = null; throw e; });
  return assets;
}
function bounds(data: MapData, ids: string[]): [[number, number], [number, number]] | null {
  const points = data.facilities.features.filter((f) => ids.length ? ids.includes(f.properties.companyId) : f.properties.origin === 'DEMO').flatMap((f) => f.geometry.coordinates[0]!);
  if (!points.length) return null;
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}
const polygons = (scene: Scene, list: { ring: [number, number][]; props: Record<string, unknown> }[]) => ({ type: 'FeatureCollection' as const, features: list.map(({ ring, props }) => ({ type: 'Feature' as const, properties: props, geometry: { type: 'Polygon' as const, coordinates: [[...ring, ring[0]!].map((p) => toLonLat(scene.origin, p))] } })) });

const Control = ({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) => <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-10 place-items-center hover:bg-canvas"><Icon name={icon} size={18} /></button>;

export function IndustrialMap({ data, view, selected, own, onSelect, showLinks, children }: {
  data: MapData; view: MapView; selected: string | null; own?: string | null; onSelect: (id: string | null) => void; showLinks: boolean; children?: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const city = useRef<{ c: LowPolyCity; scene: Scene } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [is3d, set3d] = useState(true);
  const select = useRef(onSelect);
  useEffect(() => { select.current = onSelect; }, [onSelect]);
  const byCompany = useMemo(() => new Map(data.facilities.features.map((f) => [f.properties.companyId, f.properties])), [data]);
  // Sağdaki panel haritanın üstünde durur; kamera boş kalan alana ortalanır.
  const padding = () => { const w = box.current?.clientWidth ?? 0; return w > 1000 ? { top: 190, bottom: 20, left: 50, right: 400 } : { top: 90, bottom: 60, left: 30, right: 50 }; };

  useEffect(() => {
    let disposed = false;
    let instance: MapLibreMap | undefined;
    let built: LowPolyCity | undefined;
    (async () => {
      const [gl, [scene, models], { createCity }] = await Promise.all([import('maplibre-gl'), loadAssets(), import('@/lib/lowpoly')]);
      if (disposed || !box.current) return;
      gl.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);
      const known = new Map(data.facilities.features.flatMap((f) => (f.properties.sceneId ? [[f.properties.sceneId, f.properties] as const] : [])));
      const drawn = new Set(scene.buildings.map((b) => b.id));
      const extra = data.facilities.features.filter((f) => !drawn.has(f.properties.sceneId ?? '')).map((f) => ({ id: f.properties.sceneId ?? f.properties.companyId, ring: f.geometry.coordinates[0]!.slice(0, -1).map((p) => toMetres(scene.origin, p)) }));
      const c = createCity(scene, models, extra, !matchMedia('(prefers-reduced-motion: reduce)').matches);
      built = c;
      const metre = 512 / (40_075_016.7 * Math.cos((scene.origin[1] * Math.PI) / 180));
      const width = (k: number): ExpressionSpecification => ['interpolate', ['exponential', 2], ['zoom'], 10, ['*', ['get', 'w'], k * metre * 2 ** 10], 22, ['*', ['get', 'w'], k * metre * 2 ** 22]];
      const line = { 'line-cap': 'round' as const, 'line-join': 'round' as const };
      instance = new gl.Map({
        container: box.current, attributionControl: false, maxPitch: 72, minZoom: 12.6, maxZoom: 19, ...PITCH, center: toLonLat(scene.origin, [620, 330]), zoom: 15, canvasContextAttributes: { antialias: true },
        maxBounds: [toLonLat(scene.origin, [-9000, -9000]), toLonLat(scene.origin, [9000, 9000])], locale: { 'Map.Title': 'Bölge haritası' },
        style: {
          version: 8,
          sky: { 'sky-color': '#7cc4ff', 'horizon-color': '#ffe9cf', 'fog-color': '#d7efd9', 'sky-horizon-blend': 0.8, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.6, 'atmosphere-blend': 0 },
          sources: {
            zone: { type: 'geojson', data: polygons(scene, [{ ring: scene.zone, props: {} }]) },
            green: { type: 'geojson', data: polygons(scene, scene.green.map((g) => ({ ring: g.r, props: { k: g.k } }))) },
            roads: { type: 'geojson', data: { type: 'FeatureCollection', features: scene.roads.map((r) => ({ type: 'Feature', properties: { c: r.c, w: r.w }, geometry: { type: 'LineString', coordinates: r.l.map((p) => toLonLat(scene.origin, p)) } })) } },
            lots: { type: 'geojson', data: polygons(scene, extra.map((e) => { const [cx, cy] = [0, 1].map((k) => e.ring.reduce((t, p) => t + p[k]!, 0) / e.ring.length) as [number, number]; return { ring: e.ring.map(([x, y]) => [cx + (x - cx) * 1.45, cy + (y - cy) * 1.75] as [number, number]), props: {} }; })) },
            pick: { type: 'geojson', data: polygons(scene, [...scene.buildings.map((b) => ({ id: b.id, ring: b.r })), ...extra].map((b) => ({ ring: b.ring, props: { id: b.id, companyId: known.get(b.id)?.companyId ?? null, name: known.get(b.id)?.name ?? null, origin: known.get(b.id)?.origin ?? null, h: c.heightOf(b.id) } }))) },
          },
          layers: [
            { id: 'land', type: 'background', paint: { 'background-color': '#b9e0a5' } },
            { id: 'zone', type: 'fill', source: 'zone', paint: { 'fill-color': '#f3e7cf' } },
            { id: 'green', type: 'fill', source: 'green', paint: { 'fill-color': ['match', ['get', 'k'], 'water', '#55c3ee', 'pitch', '#4fbf86', 'wood', '#8fce84', 'forest', '#8fce84', 'scrub', '#a9d694', '#a2d98b'] } },
            { id: 'lots', type: 'fill', source: 'lots', paint: { 'fill-color': '#ffd9a0' } },
            { id: 'road-edge', type: 'line', source: 'roads', layout: line, paint: { 'line-color': '#fffaf0', 'line-width': width(1.45) } },
            { id: 'road', type: 'line', source: 'roads', layout: line, paint: { 'line-color': ['match', ['get', 'c'], 'trunk', '#6d729c', 'primary', '#6d729c', 'construction', '#e3cfa6', '#8d92b5'], 'line-width': width(1) } },
            { id: 'road-mark', type: 'line', source: 'roads', minzoom: 15, filter: ['in', ['get', 'c'], ['literal', ['trunk', 'primary', 'tertiary', 'unclassified']]], paint: { 'line-color': '#ffe08a', 'line-width': width(0.06), 'line-dasharray': [8, 8] } },
            { id: 'boundary', type: 'line', source: 'zone', paint: { 'line-color': '#ff8a5c', 'line-width': 2.5, 'line-dasharray': [3, 2] } },
            { id: 'pick', type: 'fill-extrusion', source: 'pick', paint: { 'fill-extrusion-opacity': 0, 'fill-extrusion-height': ['get', 'h'] } },
          ],
        },
      });
      map.current = instance;
      instance.on('load', () => {
        if (disposed || !instance) return;
        instance.addLayer(c.layer);
        city.current = { c, scene };
        setReady(true);
      });
      const tip = new gl.Popup({ closeButton: false, closeOnClick: false, offset: 16, maxWidth: '260px' });
      instance.on('mousemove', 'pick', (e) => {
        const p = e.features?.[0]?.properties;
        if (!p || !instance) return;
        instance.getCanvas().style.cursor = p.companyId ? 'pointer' : '';
        const el = document.createElement('div'); el.className = 'text-sm font-semibold text-ink'; el.textContent = p.name ? `${p.name}${p.origin === 'DEMO' ? ' · örnek veri' : ''}` : 'Firması henüz eşleştirilmedi';
        tip.setLngLat(e.lngLat).setDOMContent(el).addTo(instance);
      });
      instance.on('mouseleave', 'pick', () => { if (instance) instance.getCanvas().style.cursor = ''; tip.remove(); });
      instance.on('click', (e) => select.current((instance!.queryRenderedFeatures(e.point, { layers: ['pick'] })[0]?.properties.companyId as string | undefined) ?? null));
    })().catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; map.current = null; city.current = null; instance?.remove(); built?.dispose(); setReady(false); };
  }, [data]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !city.current) return;
    const themed = view.legend.length > 0;
    city.current.c.paint(themed ? new Map([...byCompany].map(([id, p]) => [p.sceneId ?? id, ROLE_COLOR[view.roles[id] ?? view.fallback]])) : null);
    const b = bounds(data, view.focus);
    if (b) m.fitBounds(b, { padding: padding(), maxZoom: 16.6, pitch: m.getPitch(), bearing: m.getBearing(), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1300 });
  }, [ready, view, data, byCompany]);

  useEffect(() => {
    if (!ready || !city.current) return;
    const { c, scene } = city.current;
    const at = (id: string) => { const p = byCompany.get(id); return p ? toMetres(scene.origin, [p.lon, p.lat]) : null; };
    c.arcs((showLinks ? view.links : []).flatMap((l) => { const [from, to] = [at(l.from), at(l.to)]; return from && to ? [{ from, to, review: l.review }] : []; }));
  }, [ready, view, showLinks, byCompany]);

  useEffect(() => {
    if (!ready || !map.current) return;
    const markers: Marker[] = [];
    const m = map.current;
    let stop = false;
    // Çakışan etiketlerden önce seçili ve ilgili olan görünür; gizlenenler yakınlaşınca açılır.
    const declutter = () => {
      const host = box.current?.getBoundingClientRect();
      if (!host) return;
      const taken = [...document.querySelectorAll('[data-map-overlay]')].map((e) => e.getBoundingClientRect());
      for (const marker of markers) {
        const el = marker.getElement(); const p = m.project(marker.getLngLat());
        const [w, h] = [el.offsetWidth, el.offsetHeight]; const r = new DOMRect(host.left + p.x - w / 2, host.top + p.y - 38 - h, w, h);
        const hidden = taken.some((t) => r.left < t.right + 4 && r.right > t.left - 4 && r.top < t.bottom + 3 && r.bottom > t.top - 3);
        el.style.visibility = hidden ? 'hidden' : 'visible';
        if (!hidden) taken.push(r);
      }
    };
    void import('maplibre-gl').then((gl) => {
      if (stop || !map.current) return;
      const themed = view.legend.length > 0;
      const rank = (p: { companyId: string; origin: string }) => (p.companyId === selected ? -1 : p.companyId === own ? 0 : themed && view.roles[p.companyId] ? 1 : p.origin === 'DEMO' ? 2 : 3);
      for (const { properties: p } of [...data.facilities.features].sort((a, b) => rank(a.properties) - rank(b.properties))) {
        const on = p.companyId === selected;
        if (!on && themed && view.focus.length > 0 && !view.focus.includes(p.companyId)) continue;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 font-sans text-xs font-bold shadow-md ${on ? 'z-10 bg-ink text-white' : 'bg-white text-ink'}`;
        const dot = document.createElement('span'); dot.className = 'size-3 rounded-full'; dot.style.background = themed ? ROLE_COLOR[view.roles[p.companyId] ?? view.fallback] : p.origin === 'DEMO' ? '#ff7a59' : '#16b8a6';
        el.append(dot, p.name.length > 26 ? `${p.name.slice(0, 24)}…` : p.name);
        el.addEventListener('click', (e) => { e.stopPropagation(); select.current(p.companyId); });
        markers.push(new gl.Marker({ element: el, anchor: 'bottom', offset: [0, -38] }).setLngLat([p.lon, p.lat]).addTo(map.current));
      }
      declutter(); m.on('move', declutter);
    });
    return () => { stop = true; m.off('move', declutter); markers.forEach((m) => m.remove()); };
  }, [ready, selected, own, view, data]);

  const camera = (next: boolean) => { set3d(next); map.current?.easeTo({ ...(next ? PITCH : flat), duration: 800 }); };
  const reset = () => { const b = bounds(data, view.focus); if (b) map.current?.fitBounds(b, { padding: padding(), maxZoom: 16.6, ...(is3d ? PITCH : flat) }); };
  const whole = () => {
    const m = map.current; const s = city.current?.scene; if (!m || !s) return;
    const z = s.zone.map((p) => toLonLat(s.origin, p)); const [xs, ys] = [z.map((p) => p[0]), z.map((p) => p[1])]; const view3 = is3d ? { pitch: 48, bearing: -62 } : flat;
    const c = m.cameraForBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: padding(), ...view3 });
    if (c) m.easeTo({ ...c, ...view3, zoom: (c.zoom ?? 13) + (is3d ? 0.45 : 0.1), duration: 1200 });
  };
  const fullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.parentElement?.requestFullscreen?.(); };

  if (failed) return (
    <div className="h-full overflow-auto bg-white p-5 xl:pt-48"><p className="mb-3 text-sm text-muted">Tarayıcınız 3D haritayı başlatamadı. Tesisler liste olarak gösteriliyor.</p>
      <ul className="max-w-xl divide-y divide-line">{data.facilities.features.map((f) => <li key={f.properties.facilityId}><button type="button" onClick={() => onSelect(f.properties.companyId)} className="flex min-h-11 w-full items-center gap-3 text-left text-sm"><span className="size-3 rounded-full" style={{ background: ROLE_COLOR[view.roles[f.properties.companyId] ?? view.fallback] }} />{f.properties.name}</button></li>)}</ul></div>
  );
  return (
    <div data-map-ready={ready} className="relative h-full overflow-hidden bg-[#b9e0a5]">
      <div ref={box} className="!absolute inset-0" />
      {!ready && <p role="status" className="absolute inset-0 grid place-items-center bg-[#cfe9f7] text-sm font-semibold text-ink">Bölge hazırlanıyor</p>}
      <div data-map-overlay className="absolute bottom-4 right-3 flex flex-col items-end gap-2 xl:right-[380px]">
        <div role="group" aria-label="Görünüm" className="flex overflow-hidden rounded-xl bg-white text-sm font-bold shadow-md">{[true, false].map((v) => <button key={String(v)} type="button" aria-pressed={is3d === v} onClick={() => camera(v)} className={`min-h-10 px-3.5 ${is3d === v ? 'bg-ink text-white' : 'hover:bg-canvas'}`}>{v ? '3D' : '2D'}</button>)}</div>
        <div className="flex flex-col overflow-hidden rounded-xl bg-white shadow-md">
          <Control icon="plus" label="Yakınlaştır" onClick={() => map.current?.zoomIn()} /><Control icon="minus" label="Uzaklaştır" onClick={() => map.current?.zoomOut()} />
          <Control icon="pin" label="Tüm bölgeyi göster" onClick={whole} /><Control icon="compass" label="Görünümü sıfırla" onClick={reset} /><Control icon="expand" label="Tam ekran" onClick={fullscreen} />
        </div>
      </div>
      <div className="pointer-events-none absolute bottom-4 left-3 right-20 flex flex-col items-start gap-2 xl:left-4 xl:right-[460px]">
        {view.legend.length > 0 && <ul className="flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-white px-3.5 py-2.5 text-xs font-medium shadow-md">{view.legend.map(([r, label]) => <li key={label} className="flex items-center gap-1.5"><span className="size-3 rounded-full" style={{ background: ROLE_COLOR[r] }} />{label}</li>)}</ul>}
        <p className="rounded-lg bg-white/90 px-2.5 py-1 text-[11px] leading-4 text-slate-700">Yerleşim © <a className="pointer-events-auto underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">OpenStreetMap katkıcıları</a>. Bina görünümü, ağaç ve araçlar temsilidir{data.missingLocation > 0 && `; ${data.missingLocation} firmanın konumu doğrulanmadı`}.</p>
      </div>
      {children}
    </div>
  );
}
