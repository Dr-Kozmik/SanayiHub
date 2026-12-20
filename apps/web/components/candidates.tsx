'use client';
import { Source } from './assistant';
import { Icon } from './icons';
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
export function CandidateCard({ c, active, onSelect, wide = false }: { c: Candidate; active: boolean; onSelect: () => void; wide?: boolean }) {
  if (wide) return <li className={`rounded-xl border p-4 ${active ? 'border-primary bg-blue-50/40' : 'border-line bg-white'}`}>
    <div className="flex items-start gap-3">
      <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary"><Icon name="network" size={24}/></span>
      <div className="min-w-0 flex-1"><button type="button" onClick={onSelect} className="block text-left font-bold hover:text-primary">{c.companyName}</button><p className="mt-1 text-sm text-muted">{c.materialName} · {num(c.quantity)} {c.unit}</p><div className="mt-2 flex flex-wrap gap-1"><MatchBadge status={c.status}/><OriginBadge origin={c.origin}/></div></div>
      {c.status !== 'REJECTED' && <span className="shrink-0 rounded-lg bg-blue-50 px-2 py-1 text-sm font-bold text-primary" title="Kural tabanlı uyum puanı">{c.score}/100</span>}
    </div>
    <p className="mt-3 flex items-center gap-1 text-sm text-muted"><Icon name="pin" size={15}/>{distance(c.distanceM)}</p>
    <div className="mt-2"><Checks checks={c.checks} onlyIssues/></div>
    {c.status !== 'REJECTED' && <div className="mt-3"><Score score={c.score} components={c.components}/><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={onSelect} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-primary">Haritada göster</button><Link href={`/app/pazar/${c.listingId}`} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white">İlanı aç</Link></div></div>}
  </li>;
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
const evidence = (value?: string|null) => value==='REPORTED'?'Kaynakta bildirildi':value==='INFERRED'?'Teknik çıkarım':'Kanıt bilinmiyor';
export function RelationItem({r,select}:{r:Relation;select?:(id:string)=>void}) {
  const side = (giver:boolean) => {
    const company=giver?r.giver:r.receiver;
    const material=giver?r.giverMaterial??r.material:r.receiverMaterial;
    return <section className="space-y-1">
      <p className="text-xs font-semibold text-muted">{giver?'Verici':'Alıcı'} · {evidence(giver?r.giverEvidence:r.receiverEvidence)}</p>
      <Link className="font-bold text-primary hover:underline" href={'/app/firmalar/'+company.id}>{company.name}</Link>
      <p>{material?.name??'Malzeme bilinmiyor'} · {(giver?r.giverForm:r.receiverForm)??'Biçim bilinmiyor'}</p>
      <p className="text-xs text-muted">{(giver?r.giverFlowType:r.receiverFlowType)??'Akış bilinmiyor'} · {(giver?r.giverScope:r.receiverScope)??'Kapsam bilinmiyor'}</p>
      <div className="flex flex-wrap gap-3 text-xs"><Source value={giver?r.giverSourceUrl:r.receiverSourceUrl} label={giver?'Verici kaynağı':'Alıcı kaynağı'}/>
      {select && <button type="button" className="font-semibold text-primary" onClick={()=>select(company.id)}>Haritada seç</button>}</div>
    </section>;
  };
  return <li className="space-y-3 rounded-xl border border-line p-3 text-sm">
    <Badge tone="amber">{r.origin==='FLOW'?'Akış adayı':'Araştırma adayı'}</Badge>
    {side(true)}
    <div className="rounded-lg bg-canvas p-2 text-xs"><b>↓ Ön işlem</b> {r.preprocessing??'Bilinmiyor'}<br/><b>Aracı tesis</b> {r.intermediaryFacilityStatus??'Bilinmiyor'}</div>
    {side(false)}
    <details><summary className="min-h-8 font-medium text-primary">Gerekçe ve doğrulanacaklar</summary>
      <div className="space-y-2 text-muted"><p>Aktarım · {r.status} · {evidence(r.evidence)}</p><p>{r.rationale}</p><p>{r.toVerify}</p>
      <p>{distance(r.distanceM??null)}</p><p>{r.economics??'Ekonomik uygunluk bilinmiyor'}</p><p>{r.impact??'Çevresel etki bilinmiyor'}</p>
      {r.review?.map(note=><p key={note}>{note}</p>)}<Source value={r.sourceUrl} label="Aktarım kaynağı"/></div></details>
  </li>;
}
