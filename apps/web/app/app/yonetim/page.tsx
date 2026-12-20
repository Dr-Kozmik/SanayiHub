'use client';
import { ClaimReview } from '@/components/membership';
import Link from 'next/link';
import { useState } from 'react';
import { useSession } from '@/components/session';
import { Async, Badge, Button, Empty, ErrorBox, OriginBadge, PageHeader, Panel } from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { date, dateTime, LEGAL, num } from '@/lib/format';
import type { Listing, MatchStatus, Origin } from '@/lib/types';

interface Overview {
  research:{total:number;withoutSource:number;duplicates:{id:string;name:string;note:string}[];relations:number;missingTransferSource:number;missingFlowSource:number;undated:number;earliest:string|null;latest:string|null};
  listingCount: number;
  companies: { origin: Origin; status: string; count: number }[]; pending: { id: string; name: string; sector: string | null; status: string; origin: Origin; createdAt: string }[];
  listings: { id: string; title: string; kind: string; origin: Origin; legalClass: Listing['legalClass']; company: { name: string } }[]; matches: { status: MatchStatus; count: number }[]; agreements: { status: string; count: number }[];
  evidence: { origin: Origin; evidence: 'REPORTED' | 'INFERRED' | 'UNKNOWN'; count: number }[]; withLocation: number; logs: { id: string; action: string; createdAt: string }[]; ai: { enabled: boolean; lastDay: string | null; attempts: number | null };
}
const ORIGIN = { DEMO: 'Örnek', RESEARCH: 'Araştırma', USER: 'Üye' };
const EVIDENCE = { REPORTED: 'kaynaklı', INFERRED: 'teknik çıkarım', UNKNOWN: 'bilinmiyor' };
const AGREEMENT: Record<string, string> = { AGREED: 'Anlaşıldı', IN_TRANSIT: 'Yolda', COMPLETED: 'Tamamlandı', CANCELLED: 'İptal' };
export default function Admin() {
  const { zone, isManager } = useSession();
  return <><PageHeader title="Bölge yönetimi" />{isManager ? <Content zoneId={zone.id} /> : <Panel><Empty>{zone.name} için yönetim yetkiniz yok.</Empty></Panel>}</>;
}
function Content({ zoneId }: { zoneId: string }) {
  const data = useApi<Overview>(`/admin/overview?zoneId=${zoneId}`);
  const [error, setError] = useState('');
  const run = async (path: string, body: unknown) => { setError(''); try { await api(path, { method: 'PATCH', body }); data.reload(); } catch (e) { setError(message(e)); } };
  const sum = (rows: { count: number }[]) => num(rows.reduce((s, r) => s + r.count, 0));
  return <>{error && <div className="mb-4"><ErrorBox error={error} /></div>}<Async state={data}>{(d) => <div className="space-y-4">
    <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3 [&>div]:bg-white [&>div]:p-4 [&_dt]:text-sm [&_dt]:text-muted"><div><dt>Firma kaydı</dt><dd className="text-2xl font-bold">{sum(d.companies)}</dd><dd className="text-sm text-muted">{d.withLocation} / {d.research.total} araştırma firmasında kaynaklı bina</dd></div><div><dt>Yayındaki ilan</dt><dd className="text-2xl font-bold">{num(d.listingCount)}</dd></div><div><dt>Açık eşleşme</dt><dd className="text-2xl font-bold">{sum(d.matches.filter((m) => m.status !== 'REJECTED'))}</dd><dd className="text-sm text-muted">{sum(d.matches.filter((m) => m.status === 'NEEDS_REVIEW'))} inceleme bekliyor</dd></div></dl>
    <Panel title="Araştırma kapsamı" action={<Link href="/app/simbiyoz" className="text-sm font-semibold text-primary">Adayları incele</Link>}>
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <p>{num(d.research.relations)} aday aktarımın {num(d.research.missingTransferSource)} tanesinde en az bir tarafın bağlantısı eksik.</p>
        <p>{num(d.research.withoutSource)} firmada kaynak bağlantısı yok. {num(d.research.missingFlowSource)} akışta bağlantı, {num(d.research.undated)} akışta erişim tarihi eksik.</p>
        <p>Akış kaynaklarına erişim dönemi · {date(d.research.earliest)??'Bilinmiyor'} – {date(d.research.latest)??'Bilinmiyor'}</p>
        <details><summary className="cursor-pointer font-semibold text-primary">Olası mükerrer kayıtlar ({d.research.duplicates.length})</summary>
        <ul className="max-h-64 divide-y divide-line overflow-y-auto">{d.research.duplicates.map(c=><li key={c.id} className="py-2"><Link href={'/app/firmalar/'+c.id} className="font-semibold text-primary">{c.name}</Link><p>{c.note}</p></li>)}</ul></details>
      </div>
    </Panel>
    <ClaimReview zoneId={zoneId} done={data.reload}/>
    <Panel title="Onay ve görünürlük">{d.pending.length ? <ul className="divide-y divide-line text-sm">{d.pending.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-3 py-3"><span className="flex-1 basis-56"><Link href={`/app/firmalar/${c.id}`} className="font-medium hover:text-primary">{c.name}</Link><span className="block text-muted">{c.sector ?? 'Sektör yok'}, {date(c.createdAt)}</span></span><Badge tone={c.status === 'PENDING' ? 'amber' : 'gray'}>{c.status === 'PENDING' ? 'Onay bekliyor' : 'Gizli'}</Badge><Button onClick={() => run(`/admin/companies/${c.id}`, { status: 'ACTIVE' })}>Onayla</Button>{c.status === 'PENDING' && <Button variant="danger" onClick={() => run(`/admin/companies/${c.id}`, { status: 'HIDDEN' })}>Gizle</Button>}</li>)}</ul> : <Empty>Bekleyen firma yok.</Empty>}</Panel>
    <Panel title="Yayındaki ilanlar">{d.listings.length ? <ul className="divide-y divide-line text-sm">{d.listings.map((l) => <li key={l.id} className="flex flex-wrap items-center gap-3 py-3"><span className="flex-1 basis-56"><Link href={`/app/pazar/${l.id}`} className="font-medium hover:text-primary">{l.title}</Link><span className="block text-muted">{l.company.name}, {l.kind === 'SUPPLY' ? `yasal sınıf: ${LEGAL[l.legalClass].toLocaleLowerCase('tr')}` : 'talep'}</span></span><OriginBadge origin={l.origin} /><Button variant="danger" onClick={() => run(`/admin/listings/${l.id}/close`, {})}>Kapat</Button></li>)}</ul> : <Empty>Yayında ilan yok.</Empty>}</Panel>
    <div className="grid items-start gap-4 lg:grid-cols-2"><Panel title="Veri güveni"><ul className="space-y-2 text-sm">{d.evidence.map((e) => <li key={e.origin + e.evidence} className="flex justify-between"><span>{ORIGIN[e.origin]} akış, {EVIDENCE[e.evidence]}</span><b>{num(e.count)}</b></li>)}{d.agreements.map((a) => <li key={a.status} className="flex justify-between"><span>Anlaşma: {AGREEMENT[a.status]}</span><b>{a.count}</b></li>)}</ul><p className="mt-4 text-sm text-muted">Gemini {d.ai.enabled ? d.ai.attempts===null?'açık':`açık, son kullanım gününde ${d.ai.attempts} çağrı` : 'kapalı; asistan kural tabanlı çalışıyor'}.</p></Panel>
      <Panel title="Son işlemler">{d.logs.length ? <ul className="max-h-80 divide-y divide-line overflow-auto text-sm">{d.logs.map((l) => <li key={l.id} className="flex justify-between gap-3 py-2"><code>{l.action}</code><span className="text-muted">{dateTime(l.createdAt)}</span></li>)}</ul> : <Empty>Kayıt yok.</Empty>}</Panel></div>
  </div>}</Async></>;
}
