'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LowPolyCity, Models, Scene } from '@/lib/lowpoly';
import { toLonLat, toMetres } from '@/lib/lowpoly-geo';
import { assignSlots } from '@/lib/slots';
import type { LocationStatus, MapCompany, MapData } from '@/lib/types';
import { Icon, type IconName } from './icons';

type P2 = [number, number];
/** geo: yalnız kaynaklı konumlar. schematic: bütün firmalar, boş parseller temsili binalarla dolu. demo: örnek firmalar. */
export type Mode = 'geo' | 'schematic' | 'demo';
export type Role = 'source' | 'eligible' | 'review' | 'rejected' | 'low' | 'mid' | 'high' | 'nodata';
export interface Link { id: string; from: string; to: string; review: boolean }
export interface MapView { roles: Record<string, Role>; links: Link[]; focus: string[]; legend: [Role, string][] }
export const ROLE_COLOR: Record<Role, string> = { source: '#0f766e', eligible: '#52b69a', review: '#b7e3d1', rejected: '#9aa6b5', low: '#ffd071', mid: '#ff8a3c', high: '#d12c25', nodata: '#c3ccd8' };
export const LOCATION_LABEL: Record<LocationStatus, string> = { mapped_footprint: 'Bina konumu OpenStreetMap\'te', address_point_candidate: 'Adresi var, binası doğrulanmadı', address_only: 'Adresi var, binası doğrulanmadı', unknown: 'Konumu bilinmiyor', demo: 'Örnek veri' };
const MAPPED = '#d9f0e5';
const VIEW = { pitch: 48, bearing: -62 };
const ZERO_PAD = {top:0,bottom:0,left:0,right:0};
const clamp = (value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
const flat = { pitch: 0, bearing: 0 };
const HOME: P2 = [-20, 190]; // Adopen ve Accado çevresi, sahne metresi
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let assets: Promise<[Scene, Models]> | null = null;
/** Sahne dosyaları uygulamanın kendi sunucusundan gelir; dış harita servisi kullanılmaz. */
function loadAssets() {
  const get = async <T,>(f: string) => { const r = await fetch(`/lowpoly/${f}.json`); if (!r.ok) throw new Error('Harita verisi yüklenemedi'); return r.json() as Promise<T>; };
  assets ??= Promise.all([get<Scene>('aosb'), get<Models>('models')]).catch((e: unknown) => { assets = null; throw e; });
  return assets;
}
interface Place { sceneId: string; ring: P2[]; at: P2; company: MapCompany; schematic: boolean }
const centre = (r: P2[]): P2 => [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
const open = (f: MapData['facilities']['features'][number], o: P2) => f.geometry.coordinates[0]!.slice(0, -1).map((p) => toMetres(o, p));
const extent = (points: P2[]): [P2, P2] => { const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])]; return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]]; };

/** Seçilen modda hangi firmanın hangi binada gösterildiği. */
function placements(data: MapData, scene: Scene, mode: Mode): Map<string, Place> {
  const companies = new Map(data.companies.map((c) => [c.id, c])); const out = new Map<string, Place>(); const taken = new Set<string>();
  for (const f of data.facilities.features) {
    const company = companies.get(f.properties.companyId); if (!company) continue;
    const sceneId = f.properties.sceneId ?? f.properties.facilityId; taken.add(sceneId);
    if ((company.origin === 'DEMO') !== (mode === 'demo') || out.has(company.id)) continue;
    const ring = open(f, scene.origin); if(ring.length<3 || ring.some(p=>!p.every(Number.isFinite))) continue; out.set(company.id, { sceneId, ring, at: centre(ring), company, schematic: false });
  }
  if (mode !== 'schematic') return out;
  const slots = [...scene.buildings, ...scene.fill]; const rings = new Map(slots.map((b) => [b.id, b.r])); const waiting = new Map(data.companies.filter((c) => c.origin !== 'DEMO' && !out.has(c.id)).map((c) => [c.recordId ?? c.id, c]));
  for (const [record, sceneId] of assignSlots([...waiting.keys()], slots, taken)) { const company = waiting.get(record)!; const ring = rings.get(sceneId)!; out.set(company.id, { sceneId, ring, at: centre(ring), company, schematic: true }); }
  return out;
}
const collection = (scene: Scene, list: { rings: P2[][]; props?: Record<string, unknown> }[]) => ({ type: 'FeatureCollection' as const, features: list.map(({ rings, props }) => ({ type: 'Feature' as const, properties: props ?? {}, geometry: { type: 'Polygon' as const, coordinates: rings.map((r) => [...r, r[0]!].map((p) => toLonLat(scene.origin, p))) } })) });
/** Gerçek kavşak kollarına zebra çizgileri. */
const zebra = (scene: Scene) => scene.cross.flatMap(([x, y, deg, w]) => { const t = (deg * Math.PI) / 180; const [c, s] = [Math.cos(t), Math.sin(t)]; const n = Math.floor((w - 1.4) / 1.15); return Array.from({ length: n }, (_, i) => { const o = (i - (n - 1) / 2) * 1.15; return { rings: [([[-1.5, o - 0.28], [1.5, o - 0.28], [1.5, o + 0.28], [-1.5, o + 0.28]] as P2[]).map(([a, b]): P2 => [x + a * c - b * s, y + a * s + b * c])] }; }); });

const Control = ({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) => <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-10 place-items-center hover:bg-canvas"><Icon name={icon} size={18} /></button>;

export function IndustrialMap({ data, mode, view, selected, own, onSelect, showLinks, children, framed = false }: {
  data: MapData; mode: Mode; view: MapView; selected: string | null; own?: string | null; onSelect: (id: string | null) => void; showLinks: boolean; children?: React.ReactNode; framed?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const city = useRef<LowPolyCity | null>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const [failed, setFailed] = useState(false);
  const [is3d, set3d] = useState(true);
  const places = useMemo(() => (scene ? placements(data, scene, mode) : new Map<string, Place>()), [data, scene, mode]);
  const owners = useMemo(() => new Map([...places.values()].map((p) => [p.sceneId, p])), [places]);
  const live = useRef({ onSelect, owners, mode });
  useEffect(() => { live.current = { onSelect, owners, mode }; }, [onSelect, owners, mode]);
  const overflow = scene && mode === 'schematic' ? data.companies.filter((c) => c.origin !== 'DEMO').length - places.size : 0;
  // Sağdaki panel haritanın üstünde durur; kamera boş kalan alana ortalanır.
  const padding = () => { const w = box.current?.clientWidth ?? 0, h=box.current?.clientHeight ?? 0; const desired = framed ? {top: 75, bottom: 65, left: 40, right: 45} : w > 1000 ? { top: 130, bottom: 70, left: 60, right: 350 } : { top: 85, bottom: 65, left: 30, right: 50 }; return {top:Math.min(desired.top,h*.22),bottom:Math.min(desired.bottom,h*.18),left:Math.min(desired.left,w*.12),right:Math.min(desired.right,w*.28)}; };

  useEffect(() => {
    let disposed = false;
    let instance: MapLibreMap | undefined;
    let built: LowPolyCity | undefined;
    let resize: ResizeObserver | undefined;
    let resizeFrame=0;
    (async () => {
      const [gl, [s, models], { createCity }] = await Promise.all([import('maplibre-gl'), loadAssets(), import('@/lib/lowpoly')]);
      if (disposed || !box.current) return;
      gl.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);
      const drawn = new Set(s.buildings.map((b) => b.id));
      const demo = data.facilities.features.filter((f) => f.properties.origin === 'DEMO' && !drawn.has(f.properties.sceneId ?? '')).map((f) => ({ id: f.properties.sceneId ?? f.properties.facilityId, ring: open(f, s.origin) })).filter(f=>f.ring.length>=3 && f.ring.every(p=>p.every(Number.isFinite)));
      const c = createCity(s, models, demo);
      built = c;
      const metre = 512 / (40_075_016.7 * Math.cos((s.origin[1] * Math.PI) / 180));
      const width = (w: number): ExpressionSpecification => ['interpolate', ['exponential', 2], ['zoom'], 10, w * metre * 2 ** 10, 22, w * metre * 2 ** 22];
      const ground = (k: keyof Scene['ground']) => s.ground[k].map((rings) => ({ rings, props: { k } }));
      const only = (k: string): ExpressionSpecification => ['==', ['get', 'k'], k];
      const geo = (d: ReturnType<typeof collection>) => ({ type: 'geojson' as const, data: d, tolerance: 0.15 });
      const home = toLonLat(s.origin, HOME);
      instance = new gl.Map({
        container: box.current, attributionControl: false, maxPitch: 58, minZoom: 13.2, maxZoom: 18.2, ...VIEW, center: home, zoom: box.current.clientWidth > 1000 ? 16.3 : 15.7, canvasContextAttributes: { antialias: true },
        maxBounds: [toLonLat(s.origin, [-9000, -9000]), toLonLat(s.origin, [9000, 9000])], locale: { 'Map.Title': 'Bölge haritası' },
        style: {
          version: 8,
          sky: { 'sky-color': '#dcebf7', 'horizon-color': '#f2f6f8', 'fog-color': '#e3edde', 'sky-horizon-blend': 0.8, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.7, 'atmosphere-blend': 0 },
          sources: {
            zone: geo(collection(s, [{ rings: [s.zone] }])), green: geo(collection(s, s.green.map((g) => ({ rings: [g.r], props: { k: g.k } })))),
            ground: geo(collection(s, (['vacant', 'verge', 'apron', 'curb', 'asphalt', 'pad'] as const).flatMap(ground))), zebra: geo(collection(s, zebra(s))),
            marks: { type: 'geojson', data: { type: 'FeatureCollection', features: s.marks.map((l) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l.map((p) => toLonLat(s.origin, p)) } })) } },
            lots: geo(collection(s, demo.map((e) => { const [cx, cy] = centre(e.ring); return { rings: [e.ring.map(([x, y]): P2 => [cx + (x - cx) * 1.45, cy + (y - cy) * 1.75])] }; }))),
            hl: geo(collection(s, [])),
            pick: geo(collection(s, [...s.buildings.map((b) => ({ id: b.id, ring: b.r, only: '' })), ...s.fill.map((b) => ({ id: b.id, ring: b.r, only: 'schematic' })), ...demo.map((d) => ({ ...d, only: 'demo' }))].map((b) => ({ rings: [b.ring], props: { id: b.id, only: b.only, h: c.heightOf(b.id) } })))),
          },
          layers: [
            { id: 'land', type: 'background', paint: { 'background-color': '#bdd49b' } },
            { id: 'zone', type: 'fill', source: 'zone', paint: { 'fill-color': '#e4e8e7' } },
            { id: 'vacant', type: 'fill', source: 'ground', filter: only('vacant'), paint: { 'fill-color': '#c2d8a0' } },
            { id: 'green', type: 'fill', source: 'green', paint: { 'fill-color': ['match', ['get', 'k'], 'water', '#7fbfdd', 'pitch', '#82b96c', 'wood', '#9cc078', 'forest', '#9cc078', 'scrub', '#abca87', '#a8cc7d'] } },
            { id: 'verge', type: 'fill', source: 'ground', filter: only('verge'), paint: { 'fill-color': '#a3c973' } },
            { id: 'lots', type: 'fill', source: 'lots', layout: { visibility: 'none' }, paint: { 'fill-color': '#dde2e5' } },
            { id: 'pad', type: 'fill', source: 'ground', filter: only('pad'), layout: { visibility: 'none' }, paint: { 'fill-color': '#e4e8e7' } },
            { id: 'apron', type: 'fill', source: 'ground', filter: only('apron'), paint: { 'fill-color': '#cdd3d8' } },
            { id: 'curb', type: 'fill', source: 'ground', filter: only('curb'), paint: { 'fill-color': '#dfe3e7' } },
            { id: 'asphalt', type: 'fill', source: 'ground', filter: only('asphalt'), paint: { 'fill-color': '#656d77' } },
            { id: 'marks', type: 'line', source: 'marks', minzoom: 14.8, paint: { 'line-color': '#f4f6f8', 'line-width': width(0.32), 'line-dasharray': [10, 14] } },
            { id: 'zebra', type: 'fill', source: 'zebra', minzoom: 15.4, paint: { 'fill-color': '#f4f6f8' } },
            { id: 'boundary', type: 'line', source: 'zone', paint: { 'line-color': '#5f7896', 'line-width': 1.6, 'line-dasharray': [4, 3] } },
            { id: 'hl', type: 'line', source: 'hl', layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': width(5) } },
            { id: 'pick', type: 'fill-extrusion', source: 'pick', paint: { 'fill-extrusion-opacity': 0, 'fill-extrusion-height': ['get', 'h'] } },
          ],
        },
      });
      const m = instance;
      map.current = m;
      let size = [box.current.clientWidth,box.current.clientHeight];
      resize = new ResizeObserver(()=>{ cancelAnimationFrame(resizeFrame); resizeFrame=requestAnimationFrame(()=>{const el=box.current;if(disposed||!el||el.clientWidth===0||el.clientHeight===0)return;const next=[el.clientWidth,el.clientHeight];if(next[0]===size[0]&&next[1]===size[1])return;size=next;m.resize();}); }); resize.observe(box.current);
      m.on('load', () => { if (disposed) return; m.jumpTo({ center: home, padding: ZERO_PAD, zoom: box.current!.clientWidth > 1000 ? 16.1 : 15.5 }); m.addLayer(c.layer); city.current = c; setScene(s); });
      m.on('idle', () => { if (box.current) { const { calls, triangles } = c.stats(); box.current.dataset.draws = `${calls}/${triangles}`; } });
      const hit = (point: Parameters<MapLibreMap['queryRenderedFeatures']>[0]) => m.queryRenderedFeatures(point as never, { layers: ['pick'] }).find((f) => !f.properties.only || f.properties.only === live.current.mode)?.properties.id as string | undefined;
      const tip = new gl.Popup({ closeButton: false, closeOnClick: false, offset: 18, maxWidth: '270px' });
      let frame = 0; let shown: string | undefined;
      m.on('mousemove', (e) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          if (disposed) return;
          if (m.isMoving()) { tip.remove(); shown = undefined; return; }
          const id = hit(e.point); if (!id) { tip.remove(); shown = undefined; m.getCanvas().style.cursor = ''; return; }
          tip.setLngLat(e.lngLat); if (id === shown) return; shown = id;
          const place = live.current.owners.get(id); m.getCanvas().style.cursor = place ? 'pointer' : '';
          const el = document.createElement('div'); el.className = 'font-sans text-sm text-ink'; const name = document.createElement('p'); name.className = 'font-bold'; name.textContent = place?.company.name ?? (id.startsWith('temsili') ? 'Şematik bina' : 'Firması henüz eşleştirilmedi'); el.append(name);
          if (place) { const note = document.createElement('p'); note.textContent = place.schematic ? 'Bina konumu doğrulanmadı' : LOCATION_LABEL[place.company.location]; el.append(note); }
          tip.setDOMContent(el).addTo(m);
        });
      });
      m.on('mouseout', () => { cancelAnimationFrame(frame); tip.remove(); shown = undefined; });
      m.on('click', (e) => { const id = hit(e.point); live.current.onSelect((id && live.current.owners.get(id)?.company.id) || null); });
    })().catch((e: unknown) => { if (!disposed) { console.warn('Harita başlatılamadı', e); setFailed(true); } });
    return () => { disposed = true; resize?.disconnect(); cancelAnimationFrame(resizeFrame); map.current = null; city.current = null; instance?.remove(); built?.dispose(); setScene(null); };
  }, [data, framed]);

  // Renk: yalnız ilgili binalar boyanır, çevre nötr kalır.
  useEffect(() => {
    const m = map.current; if (!scene || !m || !city.current) return;
    const paint = new Map<string, string>(); const strong: P2[][] = [];
    for (const [id, p] of places) {
      const role = view.roles[id] ?? (id === selected ? 'source' : undefined);
      if (role) { paint.set(p.sceneId, ROLE_COLOR[role]); if (role !== 'nodata' && role !== 'rejected') strong.push(p.ring); } else if (mode !== 'schematic' || !p.schematic) paint.set(p.sceneId, MAPPED);
      if (id === selected && role !== 'source' && !strong.includes(p.ring)) strong.push(p.ring);
    }
    city.current.show('demo', mode === 'demo'); city.current.show('fill', mode === 'schematic');
    m.setLayoutProperty('lots', 'visibility', mode === 'demo' ? 'visible' : 'none'); m.setLayoutProperty('pad', 'visibility', mode === 'schematic' ? 'visible' : 'none');
    city.current.paint(paint); (m.getSource('hl') as GeoJSONSource).setData(collection(scene, strong.map((r) => ({ rings: [r] }))));
  }, [scene, places, view, selected, mode]);

  useEffect(() => {
    const c = city.current; if (!scene || !c) return;
    c.arcs((showLinks ? view.links : []).flatMap((l) => { const [a, b] = [places.get(l.from), places.get(l.to)]; return a && b && a !== b ? [{ from: a.at, to: b.at, fromZ: c.heightOf(a.sceneId), toZ: c.heightOf(b.sceneId), review: l.review }] : []; }));
  }, [scene, places, view, showLinks]);

  const focus = useRef<(to?: 'home') => void>(() => {});
  const camera = useRef('');
  useEffect(() => {
    focus.current = (to) => {
      const m = map.current; if (!m || !scene) return;
      if (!box.current?.clientWidth || !box.current.clientHeight) return;
      m.stop();
      const base = { pitch: is3d ? clamp(m.getPitch(),0,58) : 0, bearing: m.getBearing(), duration: still() ? 0 : 700, padding: ZERO_PAD };
      const pad = padding();
      if(to==='home') {m.easeTo({...base,...(is3d?VIEW:flat),center:toLonLat(scene.origin,HOME),zoom:framed?15.5:16.1});return;}
      const one = selected ? places.get(selected) : undefined;
      if(one) {m.easeTo({...base,center:toLonLat(scene.origin,one.at),zoom:clamp(m.getZoom(),15.6,17.2)});return;}
      const group = view.focus.flatMap(id=>places.get(id)?.ring??[]);
      const points = group.length ? group : mode==='demo' ? [...places.values()].flatMap(p=>p.ring) : [];
      if(points.length) {
        const [a,b]=extent(points);
        const target=m.cameraForBounds([toLonLat(scene.origin,a),toLonLat(scene.origin,b)],{padding:pad,bearing:base.bearing,maxZoom:16.7});
        if(target?.center && Number.isFinite(target.zoom)) m.easeTo({...base,center:target.center,zoom:clamp(target.zoom!,13.2,16.7)});
      }
    };
  });
  useEffect(() => {
    if (!scene) return;
    // Aynı hedefe ikinci kez gidilmez; ilk açılışta yalnız odak varsa hareket edilir.
    const spot = selected ? places.get(selected)?.sceneId ?? '' : ''; const group = view.focus.filter((id) => places.has(id)).join(); const key = `${mode}|${spot}|${group}`;
    const before = camera.current; camera.current = key;
    if (before === key || (!spot && !group && mode !== 'demo')) return;
    focus.current();
  }, [scene, places, view, selected, mode]);

  // Etiketler: seçili, sonuç ve yakındaki birkaç firma; uzakta temsili firmalar kümelenir.
  useEffect(() => {
    const m = map.current; const c = city.current; if (!scene || !m || !c) return;
    let stop = false; let key = ''; let frame = 0;
    const items = new Map<string, { marker: Marker; height: number; group?: boolean }>();
    void import('maplibre-gl').then((gl) => {
      if (stop) return;
      const label = (p: Place, role: Role | undefined) => {
        const el = document.createElement('button'); el.type = 'button'; const on = p.company.id === selected;
        el.className = `map-label ${on ? 'map-label-on' : ''}`; el.title = `${p.company.name}${p.schematic ? ' (şematik nokta)' : ''}`;
        const text = document.createElement('span'); text.textContent = p.company.name.length > 24 ? `${p.company.name.slice(0, 22).trimEnd()}…` : p.company.name; el.append(text);
        if (role) text.style.setProperty('--dot', ROLE_COLOR[role]); if (role) text.dataset.role = role;
        el.addEventListener('click', (e) => { e.stopPropagation(); live.current.onSelect(p.company.id); });
        return new gl.Marker({ element: el, anchor: 'bottom' }).setLngLat(toLonLat(scene.origin, p.at));
      };
      const settle = () => { // çatı yüksekliğine otur, çakışanı gizle
        const host = box.current?.getBoundingClientRect(); if (!host) return;
        const ppm = (512 * 2 ** m.getZoom()) / (40_075_016.7 * Math.cos((scene.origin[1] * Math.PI) / 180)); const lift = ppm * Math.sin((m.getPitch() * Math.PI) / 180);
        const taken = [...(box.current?.parentElement?.querySelectorAll('[data-map-overlay]') ?? [])].map((e) => e.getBoundingClientRect());
        const boxes = [...items.values()].filter((i) => !i.group).map(({ marker, height }) => { const el = marker.getElement(); const p = m.project(marker.getLngLat()); return { marker, el, y: -height * lift, r: new DOMRect(host.left + p.x - el.offsetWidth / 2, host.top + p.y - height * lift - el.offsetHeight, el.offsetWidth, el.offsetHeight) }; });
        for (const i of items.values()) if (i.group) taken.push(i.marker.getElement().getBoundingClientRect());
        for (const { marker, el, y, r } of boxes) { marker.setOffset([0, y]); const hidden = taken.some((t) => r.left < t.right + 3 && r.right > t.left - 3 && r.top < t.bottom + 2 && r.bottom > t.top - 2); el.style.visibility = hidden ? 'hidden' : 'visible'; if (!hidden) taken.push(r); }
      };
      const layout = () => {
        const zoom = m.getZoom(); const seen = m.getBounds(); const all = [...places.values()]; const visible = all.filter((p) => seen.contains(toLonLat(scene.origin, p.at)));
        const themed = Object.keys(view.roles).length > 0; const order: Role[] = ['source', 'eligible', 'review', 'high', 'mid', 'low', 'nodata', 'rejected'];
        const rank = (p: Place) => (p.company.id === selected ? -2 : view.roles[p.company.id] ? order.indexOf(view.roles[p.company.id]!) : p.company.id === own ? 8 : p.schematic ? 10 : 9);
        const mid = toMetres(scene.origin, m.getCenter().toArray() as P2); const away = (p: Place) => Math.hypot(p.at[0] - mid[0], p.at[1] - mid[1]);
        const many = mode === 'schematic'; const clustered = many && !themed && zoom < 15.5;
        const named = visible.filter((p) => p.company.id === selected || view.roles[p.company.id] || !p.schematic || (many && !themed && zoom >= 15.5)).sort((a, b) => rank(a) - rank(b) || away(a) - away(b)).slice(0, many ? 22 : 30);
        const next = new Map<string, () => { marker: Marker; height: number; group?: boolean }>(named.map((p) => [`${p.company.id}|${rank(p)}`, () => ({ marker: label(p, view.roles[p.company.id]), height: c.heightOf(p.sceneId) })]));
        if (clustered) { // ekranda 58 pikselden yakın firmalar tek balonda; hiçbir kayıt gizlenmez
          const groups: { x: number; y: number; list: Place[] }[] = [];
          for (const p of visible) { if (!p.schematic || p.company.id === selected) continue; const { x, y } = m.project(toLonLat(scene.origin, p.at)); const g = groups.find((q) => Math.hypot(q.x - x, q.y - y) < 58); if (g) g.list.push(p); else groups.push({ x, y, list: [p] }); }
          for (const { list } of groups) next.set(`c${zoom.toFixed(1)}|${list[0]!.company.id}|${list.length}`, () => {
            const el = document.createElement('button'); el.type = 'button'; el.className = 'map-cluster'; el.textContent = String(list.length); el.setAttribute('aria-label', `${list.length} firma, yakınlaştır`); const at = toLonLat(scene.origin,centre(list.map(p=>p.at)));
            el.addEventListener('click', (e) => { e.stopPropagation(); m.easeTo({ center: toLonLat(scene.origin, centre(list.map((p) => p.at))), zoom: Math.min(16.4, zoom + 1.4), duration: still() ? 0 : 900 }); }); return { marker: new gl.Marker({ element: el, anchor: 'center' }).setLngLat(at), height: 0, group: true }; });
        }
        const now = [...next.keys()].join(); if (now !== key) { key = now; items.forEach((i) => i.marker.remove()); items.clear(); for (const [k, make] of next) { const item = make(); item.marker.addTo(m); items.set(k, item); } }
        settle();
      };
      const move = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (!stop) settle(); }); };
      m.on('move', move); m.on('moveend', layout); layout();
      cleanup = () => { m.off('move', move); m.off('moveend', layout); };
    });
    let cleanup = () => {};
    return () => { stop = true; cancelAnimationFrame(frame); cleanup(); items.forEach((i) => i.marker.remove()); };
  }, [scene, places, view, selected, own, mode]);

  const tilt = (next: boolean) => { set3d(next); map.current?.stop(); map.current?.easeTo({ ...(next ? VIEW : flat), padding:ZERO_PAD, duration: still() ? 0 : 550 }); };
  const whole = () => {
    const m = map.current; if (!m || !scene) return; const [a, b] = extent(scene.zone); const look = is3d ? { pitch: 48, bearing: -62 } : flat;
    m.stop(); const c = m.cameraForBounds([toLonLat(scene.origin, a), toLonLat(scene.origin, b)], { padding: padding(), bearing:look.bearing,maxZoom:16.7 }); if (c?.center && Number.isFinite(c.zoom)) m.easeTo({center:c.center, ...look, padding:ZERO_PAD, zoom:clamp(c.zoom!,13.2,16.7), duration: still() ? 0 : 700 });
  };
  const fullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.parentElement?.requestFullscreen?.(); };

  if (failed) return (
    <div className="relative h-full overflow-auto bg-white">{children}<div className={framed ? 'p-5 pt-56' : 'p-5 pt-64 xl:pl-[330px] xl:pr-[400px] xl:pt-36'}><p className="mb-3 text-sm text-muted">Tarayıcınız 3D haritayı başlatamadı. Firmalar liste olarak gösteriliyor.</p>
      <ul className="max-w-xl divide-y divide-line">{data.companies.filter((c) => (c.origin === 'DEMO') === (mode === 'demo')).map((c) => <li key={c.id}><button type="button" onClick={() => onSelect(c.id)} className="flex min-h-11 w-full items-center gap-3 text-left text-sm"><span className="size-3 shrink-0 rounded-full" style={{ background: ROLE_COLOR[view.roles[c.id] ?? 'nodata'] }} /><span>{c.name}<span className="block text-muted">{LOCATION_LABEL[c.location]}</span></span></button></li>)}</ul></div></div>
  );
  return (
    <div data-map-ready={scene !== null} data-map-mode={mode} data-placed={places.size} className="relative h-full overflow-hidden bg-[#bdd49b]">
      <div ref={box} data-map-box className="!absolute inset-0" />
      {!scene && <p role="status" className="absolute inset-0 grid place-items-center bg-[#e3ebe6] text-sm font-semibold text-ink">Bölge hazırlanıyor</p>}
      <div data-map-overlay className={framed ? "absolute right-3 top-3 flex flex-col items-end gap-2" : "absolute bottom-4 left-3 flex flex-col items-start gap-2 xl:left-4"}>
        <div role="group" aria-label="Görünüm" className="flex overflow-hidden rounded-xl bg-white text-sm font-bold shadow-md">{[true, false].map((v) => <button key={String(v)} type="button" aria-pressed={is3d === v} onClick={() => tilt(v)} className={`min-h-10 px-3.5 ${is3d === v ? 'bg-ink text-white' : 'hover:bg-canvas'}`}>{v ? '3D' : '2D'}</button>)}</div>
        <div className="flex flex-col overflow-hidden rounded-xl bg-white shadow-md">
          <Control icon="plus" label="Yakınlaştır" onClick={() => {const m=map.current;if(m){m.stop();m.easeTo({zoom:clamp(m.getZoom()+.6,13.2,18.2),duration:still()?0:250,padding:ZERO_PAD});}}} /><Control icon="minus" label="Uzaklaştır" onClick={() => {const m=map.current;if(m){m.stop();m.easeTo({zoom:clamp(m.getZoom()-.6,13.2,18.2),duration:still()?0:250,padding:ZERO_PAD});}}} />
          <Control icon="pin" label="Bölgeye dön" onClick={whole} /><Control icon="compass" label="Görünümü sıfırla" onClick={() => focus.current('home')} /><Control icon="expand" label="Tam ekran" onClick={fullscreen} />
        </div>
      </div>
      <div className={framed ? "pointer-events-none absolute bottom-3 left-3 right-3 flex flex-col items-start gap-2" : "pointer-events-none absolute bottom-4 left-[118px] right-3 flex flex-col items-start gap-2 xl:left-[128px] xl:right-[380px]"}>
        {view.legend.length > 0 && <ul data-map-overlay className="flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-white px-3.5 py-2.5 text-xs font-medium shadow-md">{view.legend.map(([r, text]) => <li key={text} className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-sm" style={{ background: ROLE_COLOR[r] }} />{text}</li>)}{showLinks && view.links.length > 0 && <li className="flex items-center gap-1.5"><span className="h-0.5 w-5 bg-[#0f766e]" />Olası bağlantı, taşıma rotası değil</li>}</ul>}
        <p className="rounded-lg bg-white/90 px-2.5 py-1 text-[11px] leading-4 text-slate-700">Harita © <a className="pointer-events-auto underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">OpenStreetMap katkıcıları</a>. <span title="Bina yüksekliği ve sahne ayrıntıları görselleştirme amaçlıdır.">3D görselleştirme</span>{overflow > 0 && ` · ${overflow} firma listede`}</p>
      </div>
      {children}
    </div>
  );
}
