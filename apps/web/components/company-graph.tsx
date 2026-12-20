'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { useApi } from '@/lib/api';
import { arrangeCompanies } from '@/lib/company-graph';
import type { Page, Ref, Relation } from '@/lib/types';
import { Icon } from './icons';
import { MaterialPicker } from './listing-form';
import { Async, Badge, Empty, inputClass } from './ui';

type StatusKey =
  | 'ALL'
  | 'Belgelenmiş akış'
  | 'Doğrudan kullanım adayı'
  | 'Ön işlem veya aracı gereken aday'
  | 'Bilgi eksik';

const STATUS_META: Record<
  Exclude<StatusKey, 'ALL'>,
  { label: string; color: string; tone: 'green' | 'blue' | 'amber' | 'gray' }
> = {
  'Belgelenmiş akış': {
    label: 'Belgelenmiş',
    color: '#008570',
    tone: 'green',
  },
  'Doğrudan kullanım adayı': {
    label: 'Doğrudan aday',
    color: '#3764cc',
    tone: 'blue',
  },
  'Ön işlem veya aracı gereken aday': {
    label: 'Ön işlem / aracı',
    color: '#c35826',
    tone: 'amber',
  },
  'Bilgi eksik': {
    label: 'Bilgi eksik',
    color: '#7665aa',
    tone: 'gray',
  },
};

const STATUS_RANK: Record<string, number> = {
  'Belgelenmiş akış': 0,
  'Doğrudan kullanım adayı': 1,
  'Ön işlem veya aracı gereken aday': 2,
  'Bilgi eksik': 3,
};

function statusTone(status: string): 'green' | 'blue' | 'amber' | 'gray' {
  if (status in STATUS_META) {
    return STATUS_META[status as Exclude<StatusKey, 'ALL'>].tone;
  }
  return 'gray';
}

function statusColor(status: string): string {
  if (status in STATUS_META) {
    return STATUS_META[status as Exclude<StatusKey, 'ALL'>].color;
  }
  return '#7665aa';
}

function bestPairStatus(items: Relation[]): string {
  return items.reduce((best, r) => {
    const rb = STATUS_RANK[best] ?? 9;
    const rr = STATUS_RANK[r.status] ?? 9;
    return rr < rb ? r.status : best;
  }, items[0]?.status ?? 'Bilgi eksik');
}

const graphButton =
  'grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-ink shadow-sm transition-colors hover:bg-slate-100 disabled:opacity-40';
const nodeRadius = (degree: number) =>
  3.2 + Math.min(18, Math.sqrt(degree) * 2.5);
const bubbleScale = (width: number) =>
  Math.min(1, Math.max(0.56, width / 1050));
const controlBtn =
  'grid size-9 place-items-center rounded-lg border border-line bg-white text-ink shadow-xs transition-colors hover:bg-canvas disabled:opacity-40';

export function CompanyGraph({ zoneId }: { zoneId: string }) {
  const [material, setMaterial] = useState<Ref | null>(null);
  const query = new URLSearchParams({
    zoneId,
    curatedOnly: 'true',
    page: '1',
    pageSize: '1000',
  });
  if (material) query.set('materialId', material.id);
  const results = useApi<Page<Relation>>('/symbiosis/opportunities?' + query);

  return (
    <section aria-label="Firma ilişkileri" className="absolute inset-0">
      <Async state={results}>
        {(data) =>
          data.items.length ? (
            <IntegratedNetwork
              key={material?.id ?? 'all'}
              relations={data.items}
              total={data.total}
              material={material}
              onMaterialChange={setMaterial}
            />
          ) : (
            <div className="absolute inset-x-4 top-16 mx-auto max-w-md rounded-xl bg-white p-5">
              <div className="mb-3 max-w-sm">
                <MaterialPicker value={material} onChange={setMaterial} />
              </div>
              <Empty>Bu kapsamda aday ilişki bulunamadı.</Empty>
            </div>
          )
        }
      </Async>
    </section>
  );
}

interface DirectedPair {
  key: string;
  from: { id: string; name: string; x: number; y: number; degree: number };
  to: { id: string; name: string; x: number; y: number; degree: number };
  relations: Relation[];
  status: string;
}

function IntegratedNetwork({
  relations,
  total,
  material,
  onMaterialChange,
}: {
  relations: Relation[];
  total: number;
  material: Ref | null;
  onMaterialChange: (m: Ref | null) => void;
}) {
  const [filters, setFilters] = useState(false);
  const [paused, setPaused] = useState(false);
  const clock = useRef(0);
  const [offsets, setOffsets] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const [statusFilter, setStatusFilter] = useState<StatusKey>('ALL');
  const [osbOnly, setOsbOnly] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [selectedPairKey, setSelectedPairKey] = useState('');
  const [hoveredId, setHoveredId] = useState('');
  const [hoveredPairKey, setHoveredPairKey] = useState('');
  const [cam, setCam] = useState({ x: 0, y: 0, zoom: 1 });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    camX: number;
    camY: number;
    moved: boolean;
    node: string;
    origin: { x: number; y: number };
  } | null>(null);
  const selectInputId = useId();

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of relations) {
      if (
        osbOnly &&
        (r.giverScope !== 'Antalya OSB Tesisi' ||
          r.receiverScope !== 'Antalya OSB Tesisi')
      ) {
        continue;
      }
      counts[r.status] = (counts[r.status] ?? 0) + 1;
    }
    return counts;
  }, [relations, osbOnly]);

  const filtered = useMemo(
    () =>
      relations.filter((r) => {
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (
          osbOnly &&
          (r.giverScope !== 'Antalya OSB Tesisi' ||
            r.receiverScope !== 'Antalya OSB Tesisi')
        ) {
          return false;
        }
        return true;
      }),
    [relations, statusFilter, osbOnly],
  );

  const { nodes, pairs } = useMemo(() => {
    if (filtered.length === 0)
      return { nodes: [], pairs: [] as DirectedPair[] };
    const { nodes: arranged } = arrangeCompanies(filtered);
    const byId = new Map(arranged.map((n) => [n.id, n]));
    const pairMap = new Map<string, DirectedPair>();
    for (const r of filtered) {
      const from = byId.get(r.giver.id);
      const to = byId.get(r.receiver.id);
      if (!from || !to) continue;
      const key = `${from.id}->${to.id}`;
      const existing = pairMap.get(key);
      if (existing) {
        existing.relations.push(r);
      } else {
        pairMap.set(key, {
          key,
          from,
          to,
          relations: [r],
          status: r.status,
        });
      }
    }
    const list = [...pairMap.values()].map((p) => ({
      ...p,
      status: bestPairStatus(p.relations),
    }));
    return { nodes: arranged, pairs: list };
  }, [filtered]);

  const bounds = useMemo(() => {
    const xs = nodes.map((n) => n.x),
      ys = nodes.map((n) => n.y);
    const minX = Math.min(...xs),
      minY = Math.min(...ys),
      maxX = Math.max(...xs),
      maxY = Math.max(...ys);
    return {
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      w: Math.max(120, maxX - minX),
      h: Math.max(90, maxY - minY),
    };
  }, [nodes]);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry)
        setViewport({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);
  // Resolve bubble collisions once per layout, independently of pan and zoom.
  const positions = useMemo(() => {
    const { width, height } = viewport;
    if (!width || !height) return new Map<string, { x: number; y: number }>();
    const sx = Math.max(1, width - 60) / bounds.w,
      sy = Math.max(100, height - 154) / bounds.h;
    const points = nodes.map((n) => ({
      id: n.id,
      x: (n.x - bounds.cx) * sx,
      y: (n.y - bounds.cy) * sy,
      r: nodeRadius(n.degree) * bubbleScale(width),
    }));
    for (let pass = 0; pass < 24; pass++) {
      for (let i = 0; i < points.length; i++) {
        const a = points[i]!;
        for (let j = i + 1; j < points.length; j++) {
          const b = points[j]!;
          const dx = a.x - b.x,
            dy = a.y - b.y;
          const min = a.r + b.r + (width < 600 ? 3 : 6);
          if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
          const distance = Math.hypot(dx, dy);
          if (distance >= min) continue;
          const push = (min - distance) / 2;
          const x = distance ? (dx * push) / distance : push,
            y = distance ? (dy * push) / distance : 0;
          a.x += x;
          a.y += y;
          b.x -= x;
          b.y -= y;
        }
        a.x = Math.max(22 - width / 2, Math.min(width / 2 - 22, a.x));
        a.y = Math.max(78 - height / 2, Math.min(height / 2 - 49, a.y));
      }
    }
    return new Map(
      points.map((p) => [
        p.id,
        { x: p.x / sx + bounds.cx, y: p.y / sy + bounds.cy },
      ]),
    );
  }, [nodes, bounds, viewport]);
  const toScreen = useCallback(
    (n: DirectedPair['from'], w: number, h: number) => {
      const offset = offsets[n.id];
      const point = positions.get(n.id) ?? n;
      const scaleX = ((w - 60) / bounds.w) * cam.zoom,
        scaleY = (Math.max(100, h - 154) / bounds.h) * cam.zoom;
      const t = clock.current;
      return {
        x:
          w / 2 +
          (point.x - bounds.cx + (offset?.x ?? 0)) * scaleX +
          cam.x +
          1.35 * Math.sin(t * 0.38 + n.y),
        y:
          h / 2 +
          (point.y - bounds.cy + (offset?.y ?? 0)) * scaleY +
          cam.y +
          1.35 * Math.cos(t * 0.31 + n.x),
        scale: cam.zoom * bubbleScale(w),
      };
    },
    [bounds, cam, offsets, positions],
  );

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w === 0 || h === 0) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (
      canvas.width !== Math.round(w * dpr) ||
      canvas.height !== Math.round(h * dpr)
    ) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const focused = selectedId || hoveredId;
    const bubbles: { x: number; y: number; r: number }[] = [];
    const captions: {
      r: number;
      x: number;
      y: number;
      label: string;
      priority: number;
    }[] = [];
    const occupied: { x: number; y: number }[] = [];
    const hasFocus = Boolean(focused || selectedPairKey);
    const neighborSet = new Set<string>();
    if (focused) {
      for (const p of pairs) {
        if (p.from.id === focused) neighborSet.add(p.to.id);
        if (p.to.id === focused) neighborSet.add(p.from.id);
      }
    }
    const selectedPair = selectedPairKey
      ? pairs.find((p) => p.key === selectedPairKey)
      : undefined;

    // 1. Draw directed edges
    for (const p of pairs) {
      const a = toScreen(p.from, w, h);
      const b = toScreen(p.to, w, h);
      const isSelectedPair = p.key === selectedPairKey;
      const isHoveredPair = p.key === hoveredPairKey;
      const isConnected =
        Boolean(focused) && (p.from.id === focused || p.to.id === focused);
      const highlighted = isSelectedPair || isHoveredPair || isConnected;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const rB =
        nodeRadius(p.to.degree) * Math.max(0.5, Math.min(1.35, a.scale)) + 3;
      const ex = b.x - (dx / dist) * rB;
      const ey = b.y - (dy / dist) * rB;
      const curve = Math.min(7, dist * 0.03);
      const mx = (a.x + ex) / 2 - (dy / dist) * curve;
      const my = (a.y + ey) / 2 + (dx / dist) * curve;

      const color = highlighted ? statusColor(p.status) : '#899bb4';
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = highlighted ? 0.94 : hasFocus ? 0.11 : 0.46;
      ctx.lineWidth = highlighted ? 1.9 : 1;
      if (p.status === 'Bilgi eksik') ctx.setLineDash([4, 4]);

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      if (highlighted || pairs.length <= 35) {
        const ang = Math.atan2(ey - my, ex - mx);
        const head = highlighted || p.status === 'Belgelenmiş akış' ? 8 : 5.5;
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(
          ex - head * Math.cos(ang - 0.42),
          ey - head * Math.sin(ang - 0.42),
        );
        ctx.lineTo(
          ex - head * Math.cos(ang + 0.42),
          ey - head * Math.sin(ang + 0.42),
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Draw company nodes
    for (const n of nodes) {
      const s = toScreen(n, w, h);
      const r = nodeRadius(n.degree) * Math.max(0.5, Math.min(1.35, s.scale));
      bubbles.push({ x: s.x, y: s.y, r });
      const isFocused = n.id === focused;
      const isPairEnd =
        selectedPair &&
        (selectedPair.from.id === n.id || selectedPair.to.id === n.id);
      const isNear = neighborSet.has(n.id) || Boolean(isPairEnd);
      const active = isFocused || isPairEnd;
      const color = active
        ? '#14204a'
        : isNear
          ? '#3565dd'
          : n.degree >= 12
            ? '#e16a46'
            : n.degree >= 6
              ? '#365fc2'
              : n.degree >= 3
                ? '#308e91'
                : n.degree >= 2
                  ? '#8073b6'
                  : '#90a4be';
      ctx.save();
      ctx.globalAlpha = !hasFocus || active || isNear ? 1 : 0.19;
      if (active) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, r + 4, 0, Math.PI * 2);
        ctx.strokeStyle = '#3565dd';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = w < 600 ? 1.2 : 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      if (r >= 13 && n.degree >= 6) {
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(n.degree), s.x, s.y);
      }
      ctx.restore();
      if (active || isNear || (!hasFocus && (n.degree >= 6 || cam.zoom > 2))) {
        const label = n.name.length > 23 ? n.name.slice(0, 21) + '…' : n.name;
        captions.push({
          x: s.x,
          y: s.y,
          r,
          label,
          priority: active ? 10000 : n.degree,
        });
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of captions.sort((a, b) => b.priority - a.priority)) {
      const active = c.priority === 10000;
      ctx.font = active
        ? '700 13px system-ui, sans-serif'
        : '500 11px system-ui, sans-serif';
      const half = ctx.measureText(c.label).width / 2 + 6;
      const x = Math.min(w - half - 5, Math.max(half + 5, c.x));
      if (
        !active &&
        (occupied.length >= (w < 600 ? 2 : cam.zoom > 2 ? 20 : 8) ||
          Math.abs(x - c.x) > 20)
      )
        continue;
      const below = c.y + c.r + 14;
      const y =
        [below, c.y - c.r - 14].find(
          (row) =>
            row > 70 &&
            row < h - 34 &&
            !occupied.some(
              (p) => Math.abs(x - p.x) < 165 && Math.abs(row - p.y) < 52,
            ) &&
            !bubbles.some(
              (p) =>
                p.r >= 8 &&
                Math.abs(p.x - x) < half + p.r &&
                Math.abs(p.y - row) < p.r + 11,
            ),
        ) ?? (active ? below : undefined);
      if (y === undefined) continue;
      occupied.push({ x, y });
      ctx.beginPath();
      ctx.roundRect(x - half, y - 10, half * 2, 20, 5);
      ctx.fillStyle = active ? '#14204a' : 'rgba(248,249,251,.93)';
      ctx.fill();
      ctx.fillStyle = active ? '#fff' : '#364766';
      ctx.fillText(c.label, x, y);
    }
  }, [
    nodes,
    pairs,
    selectedId,
    selectedPairKey,
    hoveredId,
    hoveredPairKey,
    toScreen,
    cam.zoom,
  ]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0,
      last = performance.now();
    const tick = (now: number) => {
      if (now - last >= 32) {
        clock.current += Math.min(64, now - last) / 1000;
        last = now;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      draw();
      if (!paused && !media.matches) frame = requestAnimationFrame(tick);
    };
    start();
    media.addEventListener('change', start);
    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      media.removeEventListener('change', start);
    };
  }, [draw, paused]);

  const hitTestNode = (sx: number, sy: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return '';
    const { width: w, height: h } = wrap.getBoundingClientRect();
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i]!;
      const s = toScreen(n, w, h);
      const r =
        nodeRadius(n.degree) * Math.max(0.5, Math.min(1.35, s.scale)) + 5;
      if (Math.hypot(sx - s.x, sy - s.y) <= r) return n.id;
    }
    return '';
  };

  const hitTestPair = (sx: number, sy: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return '';
    const { width: w, height: h } = wrap.getBoundingClientRect();
    let best = '';
    let bestDist = 9;
    for (const p of pairs) {
      const a = toScreen(p.from, w, h);
      const b = toScreen(p.to, w, h);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const curve = Math.min(7, dist * 0.03);
      const mx = (a.x + b.x) / 2 - (dy / dist) * curve;
      const my = (a.y + b.y) / 2 + (dx / dist) * curve;
      for (let t = 0.15; t <= 0.85; t += Math.min(0.12, 12 / dist)) {
        const bx = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x;
        const by = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y;
        const d = Math.hypot(sx - bx, sy - by);
        if (d < bestDist) {
          bestDist = d;
          best = p.key;
        }
      }
    }
    return best;
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!e.isPrimary) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const node = hitTestNode(e.clientX - rect.left, e.clientY - rect.top);
    dragRef.current = {
      node,
      origin: offsets[node] ?? { x: 0, y: 0 },
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      camX: cam.x,
      camY: cam.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      if (drag.node) {
        const { width, height } = e.currentTarget.getBoundingClientRect();
        setOffsets((old) => ({
          ...old,
          [drag.node]: {
            x: drag.origin.x + (dx * bounds.w) / ((width - 60) * cam.zoom),
            y:
              drag.origin.y +
              (dy * bounds.h) / (Math.max(100, height - 154) * cam.zoom),
          },
        }));
        setHoveredId(drag.node);
        return;
      }
      setCam((c) => ({ ...c, x: drag.camX + dx, y: drag.camY + dy }));
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const nid = hitTestNode(sx, sy);
    const pid = nid ? '' : hitTestPair(sx, sy);
    if (nid !== hoveredId) setHoveredId(nid);
    if (pid !== hoveredPairKey) setHoveredPairKey(pid);
  };

  const handlePointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (drag?.moved) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const nid = hitTestNode(sx, sy);
    if (nid) {
      setSelectedId(nid);
      setSelectedPairKey('');
      return;
    }
    const pid = hitTestPair(sx, sy);
    if (pid) {
      setSelectedPairKey(pid);
      setSelectedId('');
      return;
    }
    setSelectedId('');
    setSelectedPairKey('');
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2,
        y = e.clientY - rect.top - rect.height / 2;
      setCam((c) => {
        const zoom = Math.max(
          0.65,
          Math.min(
            4.5,
            c.zoom *
              Math.exp(-Math.max(-150, Math.min(150, e.deltaY)) * 0.0018),
          ),
        );
        return {
          zoom,
          x: x - ((x - c.x) * zoom) / c.zoom,
          y: y - ((y - c.y) * zoom) / c.zoom,
        };
      });
    };
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => canvas.removeEventListener('wheel', wheel);
  }, []);

  const selectedNode = nodes.find((n) => n.id === selectedId);
  const selectedPair = pairs.find((p) => p.key === selectedPairKey);
  const nodeOutgoing = selectedNode
    ? filtered.filter((r) => r.giver.id === selectedNode.id)
    : [];
  const nodeIncoming = selectedNode
    ? filtered.filter((r) => r.receiver.id === selectedNode.id)
    : [];

  const totalVisible = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#f8f9fb]">
      <button
        type="button"
        aria-expanded={filters}
        title="Ara ve filtrele"
        aria-label="Ara ve filtrele"
        onClick={() => setFilters(!filters)}
        className={graphButton + ' absolute top-4 left-4 z-10'}
      >
        <Icon name="search" size={18} />
      </button>
      {filters && (
        <div className="absolute top-17 left-4 z-20 max-h-[70%] w-[min(340px,90%)] space-y-3 overflow-auto rounded-2xl bg-white p-4 shadow-xl">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-56 flex-1 sm:max-w-xs">
              <MaterialPicker value={material} onChange={onMaterialChange} />
            </div>
            <div className="min-w-48 flex-1 sm:max-w-xs">
              <label htmlFor={selectInputId} className="sr-only">
                Grafikte firma seç
              </label>
              <select
                id={selectInputId}
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setFilters(false);
                  setSelectedPairKey('');
                }}
                className={inputClass}
              >
                <option value="">Firma seç ({nodes.length})</option>
                {[...nodes]
                  .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
              </select>
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas/60 px-3 py-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={osbOnly}
                onChange={(e) => setOsbOnly(e.target.checked)}
                className="size-4 accent-primary"
              />
              Yalnızca Antalya OSB içi
            </label>
          </div>

          {/* Status filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === 'ALL'
                  ? 'bg-ink text-white'
                  : 'border border-line bg-canvas/60 text-ink hover:bg-canvas'
              }`}
            >
              Tümü ({totalVisible})
            </button>
            {(
              Object.entries(STATUS_META) as [
                Exclude<StatusKey, 'ALL'>,
                (typeof STATUS_META)[Exclude<StatusKey, 'ALL'>],
              ][]
            ).map(([key, meta]) => {
              const count = statusCounts[key] ?? 0;
              const active = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(active ? 'ALL' : key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-ink text-white'
                      : 'border border-line bg-white text-ink hover:bg-canvas'
                  }`}
                >
                  <span
                    className="inline-block size-2 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div ref={wrapRef} className="absolute inset-0">
        <div
          className="absolute right-4 top-4 z-10 flex gap-1.5"
          aria-label="Grafik kontrolleri"
        >
          <button
            type="button"
            className={graphButton + ' motion-reduce:hidden'}
            title={paused ? 'Hareketi başlat' : 'Hareketi durdur'}
            aria-label={paused ? 'Hareketi başlat' : 'Hareketi durdur'}
            onClick={() => setPaused(!paused)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path
                d={paused ? 'M4 2L14 8L4 14Z' : 'M4 2h3v12H4zM9 2h3v12H9z'}
              />
            </svg>
          </button>
          <button
            type="button"
            title="Yakınlaştır"
            aria-label="Grafiği yakınlaştır"
            className={graphButton}
            onClick={() =>
              setCam((c) => ({ ...c, zoom: Math.min(4.5, c.zoom * 1.25) }))
            }
            disabled={cam.zoom >= 4.5}
          >
            <Icon name="plus" size={16} />
          </button>
          <button
            type="button"
            title="Uzaklaştır"
            aria-label="Grafiği uzaklaştır"
            className={graphButton}
            onClick={() =>
              setCam((c) => ({ ...c, zoom: Math.max(0.65, c.zoom * 0.8) }))
            }
            disabled={cam.zoom <= 0.65}
          >
            <Icon name="minus" size={16} />
          </button>
          <button
            type="button"
            title="Ortala"
            aria-label="Grafiği ortala"
            className={graphButton}
            onClick={() => {
              setOffsets({});
              setCam({ x: 0, y: 0, zoom: 1 });
              setSelectedId('');
              setSelectedPairKey('');
            }}
          >
            <Icon name="expand" size={16} />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          aria-label="Antalya OSB yönlü endüstriyel simbiyoz ağı"
          className={`block touch-none h-full w-full ${hoveredId || hoveredPairKey ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            setHoveredId('');
            setHoveredPairKey('');
          }}
          onPointerCancel={() => {
            dragRef.current = null;
            setHoveredId('');
            setHoveredPairKey('');
          }}
        />

        <div className="pointer-events-none absolute bottom-4 right-5 text-xs font-medium text-muted">
          {nodes.length} firma · {filtered.length}
          {filtered.length !== total ? ` / ${total}` : ''} ilişki
        </div>
        {!nodes.length && (
          <div className="absolute inset-x-4 top-1/2 text-center text-sm text-ink">
            Filtreye uygun ilişki yok.{' '}
            <button
              className="underline"
              onClick={() => {
                setStatusFilter('ALL');
                setOsbOnly(false);
              }}
            >
              Filtreleri temizle
            </button>
          </div>
        )}
      </div>

      {/* Integrated detail panel for selected company */}
      {selectedNode && (
        <div className="absolute inset-x-3 bottom-3 z-10 mx-auto max-h-[44%] max-w-3xl overflow-auto rounded-2xl bg-white/95 p-4 shadow-xl backdrop-blur sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto text-base font-bold text-ink">
              {selectedNode.name}
            </h2>
            <Badge tone="blue">{nodeOutgoing.length} giden</Badge>
            <Badge tone="green">{nodeIncoming.length} gelen</Badge>
            <Link
              href={`/app/firmalar/${selectedNode.id}`}
              className="text-sm font-semibold text-primary hover:underline"
            >
              Firma profili
            </Link>
            <button
              type="button"
              aria-label="Seçimi kapat"
              onClick={() => setSelectedId('')}
              className={controlBtn}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Giden Akışlar — Verici ({nodeOutgoing.length})
              </h3>
              {nodeOutgoing.length === 0 ? (
                <p className="text-sm text-muted">Giden akış yok.</p>
              ) : (
                <ul className="max-h-60 space-y-2 overflow-auto pr-1">
                  {nodeOutgoing.map((r) => (
                    <li
                      key={r.id}
                      className="rounded-lg border border-line bg-white p-3 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <button
                          type="button"
                          className="text-left font-semibold text-primary hover:underline"
                          onClick={() => setSelectedId(r.receiver.id)}
                        >
                          → {r.receiver.name}
                        </button>
                        <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs font-medium text-ink">
                        {r.giverMaterial?.name ?? r.material.name}
                        {r.receiverMaterial &&
                        r.receiverMaterial.id !== r.giverMaterial?.id
                          ? ` → ${r.receiverMaterial.name}`
                          : ''}
                      </p>
                      {r.preprocessing && (
                        <p className="mt-0.5 text-xs text-muted">
                          Ön işlem: {r.preprocessing}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Gelen Akışlar — Alıcı ({nodeIncoming.length})
              </h3>
              {nodeIncoming.length === 0 ? (
                <p className="text-sm text-muted">Gelen akış yok.</p>
              ) : (
                <ul className="max-h-60 space-y-2 overflow-auto pr-1">
                  {nodeIncoming.map((r) => (
                    <li
                      key={r.id}
                      className="rounded-lg border border-line bg-white p-3 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <button
                          type="button"
                          className="text-left font-semibold text-primary hover:underline"
                          onClick={() => setSelectedId(r.giver.id)}
                        >
                          ← {r.giver.name}
                        </button>
                        <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs font-medium text-ink">
                        {r.giverMaterial?.name ?? r.material.name}
                        {r.receiverMaterial &&
                        r.receiverMaterial.id !== r.giverMaterial?.id
                          ? ` → ${r.receiverMaterial.name}`
                          : ''}
                      </p>
                      {r.preprocessing && (
                        <p className="mt-0.5 text-xs text-muted">
                          Ön işlem: {r.preprocessing}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Integrated detail panel for selected directed edge (all materials between pair) */}
      {selectedPair && (
        <div className="absolute inset-x-3 bottom-3 z-10 mx-auto max-h-[44%] max-w-3xl overflow-auto rounded-2xl bg-white/95 p-4 shadow-xl backdrop-blur sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto text-base font-bold text-ink">
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => {
                  setSelectedId(selectedPair.from.id);
                  setSelectedPairKey('');
                }}
              >
                {selectedPair.from.name}
              </button>
              {' → '}
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => {
                  setSelectedId(selectedPair.to.id);
                  setSelectedPairKey('');
                }}
              >
                {selectedPair.to.name}
              </button>
            </h2>
            <Badge>{selectedPair.relations.length} malzeme akışı</Badge>
            <button
              type="button"
              aria-label="Bağlantı seçimini kapat"
              onClick={() => setSelectedPairKey('')}
              className={controlBtn}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {selectedPair.relations.map((r) => (
              <li
                key={r.id}
                className="rounded-lg border border-line bg-white p-3.5 text-sm space-y-1.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">
                    {r.giverMaterial?.name ?? r.material.name}
                    {r.receiverMaterial &&
                    r.receiverMaterial.id !== r.giverMaterial?.id
                      ? ` → ${r.receiverMaterial.name}`
                      : ''}
                  </span>
                  <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                  <Badge>{r.priority}</Badge>
                </div>
                {r.preprocessing && (
                  <p className="text-xs text-muted">
                    <b className="text-ink">Ön işlem:</b> {r.preprocessing}
                  </p>
                )}
                {r.intermediaryFacilityStatus && (
                  <p className="text-xs text-muted">
                    <b className="text-ink">Aracı tesis:</b>{' '}
                    {r.intermediaryFacilityStatus}
                  </p>
                )}
                {r.rationale && (
                  <p className="text-xs text-muted">
                    <b className="text-ink">Gerekçe:</b> {r.rationale}
                  </p>
                )}
                {r.toVerify && (
                  <p className="text-xs text-muted">
                    <b className="text-ink">Doğrulanacak:</b> {r.toVerify}
                  </p>
                )}
                <div className="flex flex-wrap gap-3 pt-1 text-xs">
                  {r.giverSourceUrl && (
                    <a
                      href={r.giverSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      Verici kaynak
                    </a>
                  )}
                  {r.receiverSourceUrl && (
                    <a
                      href={r.receiverSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      Alıcı kaynak
                    </a>
                  )}
                  {r.sourceUrl && (
                    <a
                      href={r.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      Transfer kanıtı
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
