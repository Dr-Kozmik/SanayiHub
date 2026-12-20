'use client';
import { useState } from 'react';
import { num } from '@/lib/format';
import type { Energy } from '@/lib/types';

const label = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** Günlük toplam (MWh), sıfır tabanlı. Ölçümsüz gün boş bırakılır; sıfır çizilmez. */
export function EnergyChart({ daily }: { daily: Energy['daily'] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!daily.some(d=>d.kwh!==null)) return <p className="py-4 text-sm text-muted">Bu dönemde ölçüm yok.</p>;
  const max = Math.max(1,...daily.map((d) => d.kwh ?? 0));
  const step = 10 ** Math.floor(Math.log10(max / 1000));
  const top = [1, 2, 2.5, 5, 10].map((k) => k * step).find((v) => v >= max / 1000)!;
  const [w, h, left, bottom] = [420, 230, 38, 28];
  const slot = (w - left) / daily.length;
  const y = (mwh: number) => 10 + (h - bottom - 10) * (1 - mwh / top);
  const active = hover === null ? null : daily[hover]!;
  const every = Math.ceil(daily.length / 7);
  return (
    <figure>
      <figcaption className="mb-1 flex justify-between text-xs text-muted"><span>Günlük tüketim, MWh</span><span aria-live="polite" className="font-medium text-ink">{active && `${label(active.date)}: ${active.kwh === null ? 'ölçüm yok' : `${num(active.kwh / 1000, 2)} MWh`}`}</span></figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`Günlük elektrik tüketimi: ${daily.map((d) => `${label(d.date)} ${d.kwh === null ? 'ölçüm yok' : `${num(d.kwh / 1000, 2)} MWh`}`).join(', ')}`} onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((k) => <g key={k}><line x1={left} x2={w} y1={y(top * k)} y2={y(top * k)} stroke="#dce5dd" /><text x={left - 8} y={y(top * k) + 4} textAnchor="end" fontSize="13" fill="#52665e">{num(top * k, 2)}</text></g>)}
        {daily.map((d, i) => (
          <g key={d.date} onMouseEnter={() => setHover(i)}>
            <rect x={left + i * slot} y={0} width={slot} height={h} fill="transparent" />
            {d.kwh !== null && <rect x={left + i * slot + slot * 0.18} width={slot * 0.64} y={y(d.kwh / 1000)} height={h - bottom - y(d.kwh / 1000)} rx="3" fill={hover === i ? '#0b5952' : '#0f766e'} />}
            {i % every === 0 && <text x={left + (i + 0.5) * slot} y={h - 8} textAnchor="middle" fontSize="13" fill="#52665e">{label(d.date)}</text>}
          </g>
        ))}
      </svg>
    </figure>
  );
}
