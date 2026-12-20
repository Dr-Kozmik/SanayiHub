'use client';
import Link from 'next/link';
import { distance, num } from '@/lib/format';
import type { Candidate, Component, Relation } from '@/lib/types';
import { Badge, Checks, MatchBadge, OriginBadge } from './ui';

export const Score = ({ score, components }: { score: number; components: Component[] }) => (
  <details className="text-sm"><summary className="min-h-8 font-semibold text-primary">Uyum puanı {score}/100</summary>
    <ul className="mt-1 space-y-1 text-muted">{components.map((c) => <li key={c.code} className="flex justify-between"><span>{c.label}</span><span className="tabular-nums">{c.points}/{c.max}</span></li>)}</ul>
    <p className="mt-1 text-xs text-muted">Kural tabanlı sıralama puanıdır, olasılık değildir.</p>
  </details>
);
export function CandidateCard({ c, active, onSelect }: { c: Candidate; active: boolean; onSelect: () => void }) {
  return (
    <li className={`rounded-xl border p-3 ${active ? 'border-primary bg-blue-50/40' : 'border-line'}`}>
      <button type="button" onClick={onSelect} className="block min-h-8 text-left font-semibold hover:text-primary">{c.companyName}</button>
      <div className="mb-2 mt-1 flex flex-wrap gap-1.5"><MatchBadge status={c.status} /><OriginBadge origin={c.origin} /></div>
      <p className="text-sm">{c.materialName}, {num(c.quantity)} {c.unit}</p>
      <p className="text-sm text-muted">{distance(c.distanceM)}</p>
      <div className="my-2"><Checks checks={c.checks} onlyIssues /></div>
      {c.status !== 'REJECTED' && <Score score={c.score} components={c.components} />}
      {c.status !== 'REJECTED' && <Link href={`/app/pazar/${c.listingId}`} className="mt-1 inline-flex min-h-9 items-center text-sm font-semibold text-primary">İlanı aç</Link>}
    </li>
  );
}
export function Comparison({ items }: { items: Candidate[] }) {
  const codes = items[0]?.checks ?? [];
  const mark = { pass: '✓', review: '?', fail: '✕' };
  return (
    <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
      <thead><tr className="border-b border-line"><th className="py-2 pr-4 font-medium text-muted">Ölçüt</th>{items.map((c) => <th key={c.listingId} className="py-2 pr-4">{c.companyName}</th>)}</tr></thead>
      <tbody className="divide-y divide-line align-top">
        <tr><th className="py-2 pr-4 font-medium">Durum</th>{items.map((c) => <td key={c.listingId} className="py-2 pr-4"><MatchBadge status={c.status} /></td>)}</tr>
        <tr><th className="py-2 pr-4 font-medium">Puan</th>{items.map((c) => <td key={c.listingId} className="py-2 pr-4">{c.status === 'REJECTED' ? 'Puanlanmadı' : `${c.score}/100`}</td>)}</tr>
        <tr><th className="py-2 pr-4 font-medium">Mesafe</th>{items.map((c) => <td key={c.listingId} className="py-2 pr-4">{distance(c.distanceM)}</td>)}</tr>
        {codes.map((k) => <tr key={k.code}><th className="py-2 pr-4 font-medium">{k.label}</th>{items.map((c) => { const x = c.checks.find((y) => y.code === k.code); return <td key={c.listingId} className="py-2 pr-4">{x ? `${mark[x.status]} ${x.detail}` : ''}</td>; })}</tr>)}
      </tbody></table></div>
  );
}
export const RelationItem = ({ r }: { r: Relation }) => (
  <li className="rounded-xl border border-line p-3 text-sm">
    <p className="font-semibold">{r.material.name}</p>
    <p className="mt-1"><Link className="text-primary hover:underline" href={`/app/firmalar/${r.giver.id}`}>{r.giver.name}</Link><span aria-label="alıcısı"> → </span><Link className="text-primary hover:underline" href={`/app/firmalar/${r.receiver.id}`}>{r.receiver.name}</Link></p>
    <div className="mt-2 flex flex-wrap gap-1.5"><Badge tone={r.evidence === 'REPORTED' ? 'green' : 'amber'}>{r.status}</Badge><Badge>{r.evidence === 'REPORTED' ? 'Kaynaklı' : 'Teknik çıkarım'}</Badge></div>
    <details className="mt-2"><summary className="min-h-8 font-medium text-primary">Gerekçe ve doğrulanacaklar</summary>
      <div className="space-y-2 text-muted">{r.rationale && <p>{r.rationale}</p>}{r.preprocessing && <p><b>Ön işlem:</b> {r.preprocessing}</p>}{r.toVerify && <p><b>Doğrulanacak:</b> {r.toVerify}</p>}{r.sourceUrl && <a className="text-primary underline" href={r.sourceUrl} target="_blank" rel="noreferrer noopener">Aktarım kaynağı</a>}</div></details>
  </li>
);
