'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { ExpressionSpecification, GeoJSONSource, GeoJSONSourceSpecification, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { coastScene } from '@/lib/scene';
import type { MapData } from '@/lib/types';
import { Icon, type IconName } from './icons';

export type Role = 'source' | 'eligible' | 'review' | 'rejected' | 'low' | 'mid' | 'high' | 'nodata' | 'muted' | 'default';
export interface Link { id: string; from: string; to: string; review: boolean }
export interface MapView { roles: Record<string, Role>; fallback: Role; links: Link[]; focus: string[]; legend: [Role, string][] }
export const ROLE_COLOR: Record<Role, string> = {
  source: '#1556e8', eligible: '#4ea3ff', review: '#f2b134', rejected: '#b9a3a6', low: '#7cc0f5', mid: '#f5b54a', high: '#d95757', nodata: '#c3cad4', muted: '#d3dae4', default: '#8fb4f2',
};
const color = ['match', ['coalesce', ['feature-state', 'role'], 'default'], ...Object.entries(ROLE_COLOR).flat(), ROLE_COLOR.default] as unknown as ExpressionSpecification;
const PITCH = { pitch: 56, bearing: -24 };

function bounds(data: MapData, ids: string[]): [[number, number], [number, number]] | null {
  const points = data.facilities.features.filter((f) => !ids.length || ids.includes(f.properties.companyId)).flatMap((f) => f.geometry.coordinates[0]!);
  if (!points.length) return null;
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}
/** Kaynak → hedef yönünde kavisli çizgi. Bağlantıyı gösterir, yol güzergâhı değildir. */
export function curve(a: [number, number], b: [number, number]): [number, number][] {
  const c = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.22, (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.22];
  return Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [0, 1].map((k) => (1 - t) ** 2 * a[k]! + 2 * t * (1 - t) * c[k]! + t ** 2 * b[k]!) as [number, number]; });
}
function arrow() {
  const size = 32;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.strokeStyle = '#1556e8'; g.lineWidth = 3; g.beginPath(); g.moveTo(6, 5); g.lineTo(27, 16); g.lineTo(6, 27); g.lineTo(12, 16); g.closePath(); g.fill(); g.stroke();
  return g.getImageData(0, 0, size, size);
}

const Control = ({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) => <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-10 place-items-center hover:bg-canvas"><Icon name={icon} size={18} /></button>;

export function IndustrialMap({ data, view, selected, onSelect, showLinks, children }: {
  data: MapData; view: MapView; selected: string | null; onSelect: (id: string | null) => void; showLinks: boolean; children?: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [is3d, set3d] = useState(true);
  const select = useRef(onSelect);
  useEffect(() => { select.current = onSelect; }, [onSelect]);
  const centers = useMemo(() => new Map(data.facilities.features.map((f) => [f.properties.companyId, [f.properties.lon, f.properties.lat] as [number, number]])), [data]);

  useEffect(() => {
    let disposed = false;
    let instance: MapLibreMap | undefined;
    (async () => {
      const gl = await import('maplibre-gl');
      if (disposed || !box.current) return;
      gl.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);
      const scene = data.zone.demoScene === 'kiyi' ? coastScene() : null;
      const empty = { type: 'FeatureCollection' as const, features: [] };
      instance = new gl.Map({
        container: box.current, attributionControl: false, maxPitch: 70, minZoom: 13, maxZoom: 20, ...PITCH, bounds: bounds(data, []) ?? undefined, fitBoundsOptions: { padding: 50, ...PITCH },
        canvasContextAttributes: { antialias: true },
        locale: { 'Map.Title': 'Bölge haritası' },
        style: {
          version: 8, light: { anchor: 'map', position: [1.4, 210, 40], intensity: 0.32, color: '#ffffff' },
          sky: { 'sky-color': '#a9d3f7', 'horizon-color': '#eaf4fd', 'fog-color': '#e3eef8', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75, 'atmosphere-blend': 0 },
          sources: {
            ground: { type: 'geojson', data: scene?.ground ?? empty }, solid: { type: 'geojson', data: scene?.solid ?? empty },
            facilities: { type: 'geojson', data: data.facilities as GeoJSONSourceSpecification['data'], promoteId: 'companyId' }, links: { type: 'geojson', data: empty },
          },
          layers: [
            { id: 'land', type: 'background', paint: { 'background-color': scene ? '#d5e2cc' : '#eaeff5' } },
            { id: 'ground', type: 'fill', source: 'ground', paint: { 'fill-antialias': true, 'fill-color': ['match', ['get', 'kind'], 'sea', '#5fb0da', 'beach', '#eadfc0', 'lot', '#e4e7e6', 'road', '#a3abb5', 'quay', '#c9ced4', '#dddddd'] } },
            { id: 'solid', type: 'fill-extrusion', source: 'solid', paint: {
              'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': ['coalesce', ['get', 'base'], 0],
              'fill-extrusion-color': ['match', ['get', 'kind'], 'filler', '#eef1f4', 'skylight', '#9fb6cc', 'tree', '#6f9e62', 'containerA', '#cf6d4a', 'containerB', '#3f78b5', 'containerC', '#d9b04c', 'crane', '#2d5f9e', 'ship', '#33475f', '#f4f4f2'] } },
            { id: 'facilities', type: 'fill-extrusion', source: 'facilities', paint: { 'fill-extrusion-color': color, 'fill-extrusion-height': ['coalesce', ['get', 'height'], 0], 'fill-extrusion-opacity': 0.96 } },
            { id: 'links-casing', type: 'line', source: 'links', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.85 } },
            { id: 'links', type: 'line', source: 'links', filter: ['!', ['get', 'review']], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#1556e8', 'line-width': 3.5 } },
            { id: 'links-review', type: 'line', source: 'links', filter: ['get', 'review'], paint: { 'line-color': '#b77900', 'line-width': 3.5, 'line-dasharray': [2, 1.2] } },
          ],
        },
      });
      map.current = instance;
      instance.on('load', () => {
        if (disposed || !instance) return;
        instance.addImage('arrow', arrow(), { pixelRatio: 1.5 });
        instance.addLayer({ id: 'links-arrow', type: 'symbol', source: 'links', layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'icon-image': 'arrow', 'icon-allow-overlap': true, 'icon-rotation-alignment': 'map' } });
        setReady(true);
      });
      const tip = new gl.Popup({ closeButton: false, closeOnClick: false, offset: 14 });
      instance.on('mousemove', 'facilities', (e) => {
        const p = e.features?.[0]?.properties;
        if (!p || !instance) return;
        instance.getCanvas().style.cursor = 'pointer';
        const el = document.createElement('div'); el.className = 'text-sm font-medium'; el.textContent = `${p.name}${p.origin === 'DEMO' ? ' · örnek veri' : ''}`;
        tip.setLngLat(e.lngLat).setDOMContent(el).addTo(instance);
      });
      instance.on('mouseleave', 'facilities', () => { if (instance) instance.getCanvas().style.cursor = ''; tip.remove(); });
      instance.on('click', (e) => select.current((instance!.queryRenderedFeatures(e.point, { layers: ['facilities'] })[0]?.properties.companyId as string | undefined) ?? null));
    })().catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; map.current = null; instance?.remove(); setReady(false); };
  }, [data]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    for (const id of centers.keys()) m.setFeatureState({ source: 'facilities', id }, { role: view.roles[id] ?? view.fallback });
    const b = bounds(data, view.focus);
    if (b) m.fitBounds(b, { padding: { top: 110, bottom: 70, left: 60, right: 60 }, maxZoom: 17.5, pitch: m.getPitch(), bearing: m.getBearing(), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 });
  }, [ready, view, data, centers]);

  useEffect(() => {
    if (!ready || !map.current) return;
    (map.current.getSource('links') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: (showLinks ? view.links : []).flatMap((l) => {
        const [a, b] = [centers.get(l.from), centers.get(l.to)];
        return a && b ? [{ type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: curve(a, b) }, properties: { id: l.id, review: l.review } }] : [];
      }),
    });
  }, [ready, view, showLinks, centers]);

  useEffect(() => {
    if (!ready || !map.current) return;
    const markers: Marker[] = [];
    let stop = false;
    void import('maplibre-gl').then((gl) => {
      if (stop || !map.current) return;
      for (const f of data.facilities.features) {
        const { companyId, name, lon, lat } = f.properties;
        if (companyId !== selected && !view.focus.includes(companyId)) continue;
        const el = document.createElement('button');
        el.type = 'button'; el.textContent = name;
        el.className = `rounded-lg border px-2.5 py-1 text-xs font-semibold shadow-sm ${companyId === selected ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink'}`;
        el.addEventListener('click', (e) => { e.stopPropagation(); select.current(companyId); });
        markers.push(new gl.Marker({ element: el, anchor: 'bottom', offset: [0, -34] }).setLngLat([lon, lat]).addTo(map.current));
      }
    });
    return () => { stop = true; markers.forEach((m) => m.remove()); };
  }, [ready, selected, view, data]);

  const camera = (next: boolean) => { set3d(next); map.current?.easeTo({ ...(next ? PITCH : { pitch: 0, bearing: 0 }), duration: 700 }); };
  const reset = () => { const b = bounds(data, view.focus); if (b) map.current?.fitBounds(b, { padding: 60, ...(is3d ? PITCH : { pitch: 0, bearing: 0 }) }); };
  const fullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.parentElement?.requestFullscreen?.(); };

  if (failed) return (
    <div className="h-full overflow-auto rounded-xl border border-line bg-white p-5"><p className="mb-3 text-sm text-muted">Tarayıcınız 3D haritayı başlatamadı. Tesisler liste olarak gösteriliyor.</p>
      <ul className="divide-y divide-line">{data.facilities.features.map((f) => <li key={f.properties.facilityId}><button type="button" onClick={() => onSelect(f.properties.companyId)} className="flex min-h-11 w-full items-center gap-3 text-left text-sm"><span className="size-3 rounded-sm" style={{ background: ROLE_COLOR[view.roles[f.properties.companyId] ?? view.fallback] }} />{f.properties.name}</button></li>)}</ul></div>
  );
  return (
    <div data-map-ready={ready} className="relative h-full overflow-hidden rounded-xl border border-line bg-[#dbe9f4] [&:fullscreen]:rounded-none">
      <div ref={box} className="!absolute inset-0" />
      <div className="absolute right-3 top-3 flex gap-2">
        <div role="group" aria-label="Görünüm" className="flex overflow-hidden rounded-lg border border-line bg-white text-sm font-semibold">{[true, false].map((v) => <button key={String(v)} type="button" aria-pressed={is3d === v} onClick={() => camera(v)} className={`min-h-10 px-4 ${is3d === v ? 'bg-primary text-white' : 'hover:bg-canvas'}`}>{v ? '3D' : '2D'}</button>)}</div>
      </div>
      <div className="absolute bottom-3 right-3 flex flex-col overflow-hidden rounded-lg border border-line bg-white">
        <Control icon="plus" label="Yakınlaştır" onClick={() => map.current?.zoomIn()} /><Control icon="minus" label="Uzaklaştır" onClick={() => map.current?.zoomOut()} />
        <Control icon="compass" label="Görünümü sıfırla" onClick={reset} /><Control icon="expand" label="Tam ekran" onClick={fullscreen} />
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 right-16 flex flex-col items-start gap-2">
        {view.legend.length > 0 && <ul className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg border border-line bg-white px-3 py-2 text-xs">{view.legend.map(([r, label]) => <li key={label} className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: ROLE_COLOR[r] }} />{label}</li>)}</ul>}
        <p className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium">{data.zone.demoScene ? 'Temsili 3D bölge, gerçek yerleşim değildir' : data.zone.name}{data.missingLocation > 0 && ` · ${data.missingLocation} firmanın konumu doğrulanmadı`}</p>
      </div>
      {children}
    </div>
  );
}
