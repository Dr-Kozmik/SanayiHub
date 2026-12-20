'use client';
import { useState } from 'react';
import { ENERGY_HOURS as H } from '@/lib/landing/energy';

const W = 360, T = 128, L = 30; const x = (i: number) => L + (i * (W - L - 8)) / 23, y = (v: number) => T - (v / 100) * (T - 14);
/** Örnek gün: tek eksen, tek seri; üretim dışı saatler gri bantla ayrılır. */
export function NightChart() {
  const [at, setAt] = useState<number | null>(null); const v = at === null ? null : H[at]!; const hour = (i: number) => `${String(i).padStart(2, '0')}:00`;
  return (
    <figure className="lp-chart">
      <figcaption>Saatlik tüketim, kWh <span>örnek gün</span></figcaption>
      <svg viewBox={`0 0 ${W} 150`} role="img" aria-label="Örnek tesisin saatlik tüketimi. Gündüz 84 ile 92 kWh arasında, üretim olmayan gece saatlerinde bile 45 kWh civarında." tabIndex={0}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(23, Math.round((((e.clientX - r.left) / r.width) * W - L) / ((W - L - 8) / 23))))); }} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setAt(((at ?? 0) + (e.key === 'ArrowRight' ? 1 : 23)) % 24); } }}>
        <rect x={x(0)} y={14} width={x(6) - x(0)} height={T - 14} className="lp-band" /><text x={x(0) + 6} y={27} className="lp-ink">Üretim yok</text>
        {[0, 50, 100].map((n) => <g key={n}><line x1={L} x2={W - 8} y1={y(n)} y2={y(n)} className="lp-grid" /><text x={L - 6} y={y(n) + 4} textAnchor="end">{n}</text></g>)}
        {[0, 6, 12, 18, 23].map((n) => <text key={n} x={x(n)} y={145} textAnchor={n === 0 ? 'start' : n === 23 ? 'end' : 'middle'}>{hour(n)}</text>)}
        <path d={H.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join('')} className="lp-line" />
        {v !== null && at !== null && <g><line x1={x(at)} x2={x(at)} y1={14} y2={T} className="lp-cross" /><circle cx={x(at)} cy={y(v)} r="4.5" className="lp-dot" /></g>}
      </svg>
      <p aria-live="polite">{v !== null && at !== null ? `${hour(at)}, ${v} kWh` : 'Saati görmek için grafiğin üzerinde gezinin.'}</p>
      <details><summary>Tablo olarak göster</summary><table><thead><tr><th>Saat</th><th>kWh</th></tr></thead><tbody>{H.map((n, i) => <tr key={i}><td>{hour(i)}</td><td>{n}</td></tr>)}</tbody></table></details>
    </figure>
  );
}
