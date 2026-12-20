'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Energy } from '@/lib/types';
import { date, dateTime, num } from '@/lib/format';
import { OriginBadge, Panel } from './ui';
import { Overview } from './overview';
import { Icon } from './icons';

const colors = [
  '#0f766e',
  '#49a986',
  '#80b99d',
  '#365d49',
  '#a5c477',
  '#a1cfc0',
  '#82978b',
];
const mwh = (v: number) => num(v / 1000, 3);
const day = (d: string) => date(d)?.slice(0, -5);
function Trend({ daily }: { daily: Energy['daily'] }) {
  const [focus, setFocus] = useState<number | null>(null);
  const top = Math.max(1, ...daily.map((d) => d.kwh ?? 0));
  const step = 10 ** Math.floor(Math.log10(top));
  const ceiling = (Math.ceil((top / step) * 2) * step) / 2;
  const points = daily.map(({ kwh }, i) => ({
    x: daily.length === 1 ? 50 : (i * 100) / (daily.length - 1),
    y: kwh === null ? null : 100 - (100 * kwh) / ceiling,
  }));
  const segments: { first: number; last: number; path: string }[] = [];
  points.forEach(({ x, y }, i) => {
    if (y === null) return;
    const prev = points[i - 1];
    if (!prev || prev.y === null)
      segments.push({ first: x, last: x, path: `M${x},${y}` });
    else {
      const mid = (x + prev.x) / 2;
      const seg = segments.at(-1)!;
      seg.last = x;
      seg.path += ` C${mid},${prev.y} ${mid},${y} ${x},${y}`;
    }
  });
  const active = focus === null ? undefined : daily[focus];
  return (
    <Panel
      title="Günlük tüketim"
      action={
        <span className="flex items-center gap-2 text-xs text-muted">
          <span className="size-2 rounded-full bg-primary" />
          MWh
        </span>
      }
    >
      <div
        className="relative mt-9 mr-4 mb-8 ml-11 h-48 text-[11px] text-muted sm:h-56 sm:text-xs"
        onMouseLeave={() => setFocus(null)}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{ bottom: i * 25 + '%' }}
            className="absolute w-full border-t border-dashed border-slate-200"
          >
            <span className="absolute right-full -translate-y-1/2 pr-2">
              {mwh((ceiling * i) / 4)}
            </span>
          </div>
        ))}
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute size-full overflow-visible"
        >
          <defs>
            <linearGradient id="energy-fill" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#0f766e" stopOpacity=".32" />
              <stop offset="1" stopColor="#0f766e" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {segments.map(({ path, first, last }, i) => {
            return (
              <g key={i}>
                <path
                  d={path + ` L${last},100 L${first},100 Z`}
                  fill="url(#energy-fill)"
                />
                <path
                  d={path}
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="3"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}
        </svg>
        {points.map(({ x, y }, i) => {
          const d = daily[i]!,
            label = day(d.date);
          return (
            <button
              type="button"
              key={d.date}
              aria-label={
                label +
                ' ' +
                (d.kwh === null ? 'Ölçüm yok' : mwh(d.kwh) + ' MWh')
              }
              onFocus={() => setFocus(i)}
              onBlur={() => setFocus(null)}
              onMouseEnter={() => setFocus(i)}
              onClick={() => setFocus(i)}
              className="absolute h-full -translate-x-1/2"
              style={{
                left: x + '%',
                width: Math.min(100 / Math.max(1, daily.length - 1), 12) + '%',
              }}
            >
              {focus === i && (
                <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-primary" />
              )}
              {y !== null && (
                <span
                  style={{ top: y + '%' }}
                  className={`absolute left-1/2 size-2.5 -translate-1/2 rounded-full border-2 border-primary bg-white ${focus === i ? 'ring-4 ring-blue-200' : ''}`}
                />
              )}
              {i % Math.ceil(daily.length / 7) === 0 && (
                <span
                  className={`absolute top-full left-1/2 mt-2 -translate-x-1/2 whitespace-nowrap ${i % (2 * Math.ceil(daily.length / 7)) ? 'hidden sm:block' : ''}`}
                >
                  {label}
                </span>
              )}
            </button>
          );
        })}
        {active && focus !== null && (
          <span
            className="pointer-events-none absolute -top-7 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-white"
            style={{ left: Math.min(75, Math.max(25, points[focus]!.x)) + '%' }}
          >
            {day(active.date)} ·{' '}
            {active.kwh === null ? 'Ölçüm yok' : mwh(active.kwh) + ' MWh'}
          </span>
        )}
      </div>
    </Panel>
  );
}
function Shares({
  rows,
  total,
}: {
  rows: Energy['perCompany'];
  total: number;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const groups = rows.slice(0, 6).map((r) => ({ name: r.name, kwh: r.kwh }));
  if (rows.length > 6)
    groups.push({
      name: 'Diğer tesisler',
      kwh: rows.slice(6).reduce((s, c) => s + c.kwh, 0),
    });
  const selected = index === null ? null : groups[index];
  return (
    <Panel title="Tüketim dağılımı">
      <div className="flex flex-wrap items-center justify-evenly gap-4 py-2 xl:min-h-64">
        <div className="relative grid size-40 place-items-center 2xl:size-48">
          <svg
            viewBox="0 0 120 120"
            className="absolute size-full -rotate-90"
            aria-hidden
          >
            <circle
              cx="60"
              cy="60"
              r="51"
              fill="none"
              stroke="#edf3ef"
              strokeWidth="13"
            />
            {total > 0 &&
              groups.map((g, i) => {
                const offset =
                  (groups.slice(0, i).reduce((s, c) => s + c.kwh, 0) * 100) /
                  total;
                const part = (g.kwh * 100) / total;
                return (
                  <circle
                    key={i}
                    cx="60"
                    cy="60"
                    r="51"
                    pathLength="100"
                    stroke={colors[i]}
                    strokeWidth={index === i ? 16 : 13}
                    strokeDasharray={`${part > 1 && part < 100 ? part - 0.65 : part} 100`}
                    strokeDashoffset={-offset}
                    fill="none"
                    opacity={selected && index !== i ? 0.32 : 1}
                    onMouseEnter={() => setIndex(i)}
                    onMouseLeave={() => setIndex(null)}
                  />
                );
              })}
          </svg>
          <div className="text-center">
            <b className="block text-xl">{mwh(selected?.kwh ?? total)}</b>
            <span className="text-xs text-muted">MWh</span>
          </div>
        </div>
        <ul className="min-w-0 flex-auto space-y-0.5 text-xs">
          {groups.map((g, i) => (
            <li key={i}>
              <button
                type="button"
                onMouseEnter={() => setIndex(i)}
                onMouseLeave={() => setIndex(null)}
                onFocus={() => setIndex(i)}
                onBlur={() => setIndex(null)}
                onClick={() => setIndex(i)}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left ${index === i ? 'bg-blue-50' : ''}`}
              >
                <span
                  style={{ background: colors[i] }}
                  className="size-2.5 shrink-0 rounded-full"
                />
                {g.name}
                <b className="ml-auto">
                  {total ? '%' + num((g.kwh * 100) / total, 1) : '–'}
                </b>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
export const sortFacilities = (rows: Energy['perCompany']) =>
  [...rows].sort((a, b) => b.kwh - a.kwh);

export function EnergyDashboard({
  e,
  summaryOnly = false,
}: {
  e: Energy;
  summaryOnly?: boolean;
}) {
  const rows = sortFacilities(e.perCompany);
  const days = e.daily.filter((d) => d.kwh !== null).length;
  const peak = rows.reduce<(typeof rows)[number] | undefined>(
    (best, r) => (!best || r.peakKw > best.peakKw ? r : best),
    undefined,
  );
  const total = e.totalKwh!;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        {date(e.from)} – {date(new Date(Date.parse(e.to!) - 1).toISOString())}
        {e.origins.map((o) => (
          <OriginBadge key={o} origin={o} />
        ))}
      </div>
      <Overview
        items={[
          {
            title: 'Toplam tüketim',
            value: mwh(total) + ' MWh',
            note: 'Ölçülen tesislerin toplamı',
            icon: 'bolt',
          },
          {
            title: 'Günlük ortalama',
            value: days ? mwh(total / days) + ' MWh' : '–',
            note: days + ' ölçüm günü',
            icon: 'chart',
          },
          {
            title: 'En yüksek yük',
            value: peak ? num(peak.peakKw, 1) + ' kW' : '–',
            note: peak?.name ?? 'Tesis verisi yok',
            icon: 'spark',
          },
          {
            title: 'Ölçülen tesis',
            value: e.measuredCount,
            note: e.companyCount + ' firma içinde',
            icon: 'network',
          },
        ]}
      />
      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Trend daily={e.daily} />
        <Shares rows={rows} total={total} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {e.anomalies.map((a) => (
          <Link
            href={'/app/firmalar/' + a.companyId}
            key={a.companyId + a.type}
            className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm hover:border-orange-400"
          >
            <span className="rounded-full bg-orange-100 p-2 text-orange-800">
              <Icon name="bolt" size={16} />
            </span>
            <div>
              <b>{a.name}</b>
              <p className="text-xs text-slate-700">{a.detail}</p>
            </div>
            <span className="ml-auto">
              <Icon name="right" size={15} />
            </span>
          </Link>
        ))}
      </div>
      <details className="text-xs text-muted">
        <summary>
          {e.anomalies.length ? e.anomalies.length + ' uyarı' : 'Uyarı yok'} ·
          Eşikler nasıl belirleniyor?
        </summary>
        Mesai dışı tüketimde en az %20 artış veya ortalamanın 4 standart sapma
        üzerinde tepe yük.
      </details>
      {!summaryOnly && <FacilityConsumption rows={rows} />}
    </>
  );
}

export function FacilityConsumption({ rows }: { rows: Energy['perCompany'] }) {
  return (
    <Panel title="Tesis bazında tüketim">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted">
            <tr className="[&>th]:p-3">
              <th>Firma</th>
              <th>Tüketim</th>
              <th>Tepe yük</th>
              <th>Mesai dışı</th>
              <th>Önceki döneme göre</th>
              <th>Kapsam</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {rows.map((c, i) => (
              <tr key={c.companyId} className="hover:bg-slate-50 [&>td]:p-3">
                <td>
                  <Link
                    href={'/app/firmalar/' + c.companyId}
                    className="flex items-center gap-2 font-semibold hover:text-primary"
                  >
                    <span
                      style={{ background: colors[Math.min(i, 6)] }}
                      className="size-2 shrink-0 rounded-full"
                    />
                    {c.name}
                  </Link>
                </td>
                <td>
                  {mwh(c.kwh)} MWh
                  <div className="mt-1 h-1 rounded bg-slate-100">
                    <div
                      className="h-full rounded bg-primary"
                      style={{
                        width:
                          (rows[0]!.kwh ? (c.kwh * 100) / rows[0]!.kwh : 0) +
                          '%',
                      }}
                    />
                  </div>
                </td>
                <td>
                  {num(c.peakKw, 1)} kW
                  <span className="block text-xs text-muted">
                    {dateTime(c.peakAt)}
                  </span>
                </td>
                <td>
                  {c.offHoursShare === null
                    ? '–'
                    : '%' + num(c.offHoursShare * 100, 1)}
                </td>
                <td>
                  {c.changePct === null ? (
                    '–'
                  ) : (
                    <span
                      className={
                        c.changePct > 0 ? 'text-orange-800' : 'text-teal-700'
                      }
                    >
                      {c.changePct > 0 ? '↗ ' : c.changePct < 0 ? '↘ ' : ''}%
                      {num(Math.abs(c.changePct), 1)}
                    </span>
                  )}
                </td>
                <td>%{num(c.coverage * 100, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
