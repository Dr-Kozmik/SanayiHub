'use client';
import Link from 'next/link';
import { use } from 'react';
import { RelationItem } from '@/components/candidates';
import { Async, Badge, ButtonLink, Empty, OriginBadge, PageHeader, Panel } from '@/components/ui';
import { useApi } from '@/lib/api';
import { FLOW, num } from '@/lib/format';
import type { Company } from '@/lib/types';

const EVIDENCE = { REPORTED: ['green', 'Kaynaklı'], INFERRED: ['amber', 'Teknik çıkarım'], UNKNOWN: ['gray', 'Bilinmiyor'] } as const;
export default function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const company = useApi<Company>(`/companies/${id}`);
  return <Async state={company}>{(c) => <>
    <PageHeader title={c.name}>{<ButtonLink variant="secondary" href={`/app/simbiyoz?firma=${c.id}`}>Simbiyoz ağı</ButtonLink>}{c.canEdit && <ButtonLink href="/app/ayarlar">Profili düzenle</ButtonLink>}</PageHeader>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <Panel title="Kaynak akışları">{c.flows.length ? [['OUTPUT', 'Çıktılar'], ['INPUT', 'Girdiler']].map(([dir, title]) => { const flows = c.flows.filter((f) => f.direction === dir); return flows.length > 0 && (
          <div key={dir} className="mb-5 last:mb-0"><h3 className="text-sm font-semibold text-muted">{title}</h3><ul className="divide-y divide-line">{flows.map((f) => <li key={f.id} className="py-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{f.material.name}</span><span className="text-muted">{FLOW[f.flowType] ?? f.flowType}</span><Badge tone={EVIDENCE[f.evidence][0]}>{EVIDENCE[f.evidence][1]}</Badge>{f.visibility === 'PRIVATE' && <Badge>Yalnız firmanız</Badge>}</div>
            <p className="mt-1 text-muted">{[f.quantity ? `${num(f.quantity)} ${f.unit} / ${f.period?.toLocaleLowerCase('tr')}` : 'Miktar bilinmiyor', f.form, f.purity].filter(Boolean).join(' · ')}</p>
            {(f.rationale || f.sourceUrl) && <details className="mt-1"><summary className="min-h-7 text-primary">Dayanak</summary><p className="text-muted">{f.rationale}{f.scope && ` Kapsam: ${f.scope}.`} {f.sourceUrl && <a href={f.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-primary underline">Kaynak</a>}</p></details>}
          </li>)}</ul></div>); }) : <Empty>Kayıtlı kaynak akışı yok.</Empty>}</Panel>
        {c.listings.length > 0 && <Panel title="İlanlar"><ul className="divide-y divide-line">{c.listings.map((l) => <li key={l.id}><Link href={`/app/pazar/${l.id}`} className="flex justify-between gap-3 py-3 text-sm hover:text-primary"><span className="font-medium">{l.title}</span><span className="whitespace-nowrap text-muted">{l.kind === 'SUPPLY' ? 'Arz' : 'Talep'}, {num(l.quantity)} {l.unit}</span></Link></li>)}</ul></Panel>}
        {c.relations.length > 0 && <Panel title="Araştırmadaki aday ilişkiler"><p className="mb-3 text-sm text-muted">Bu kayıtlar doğrulanmış ticari ilişki değildir.</p><ul className="grid gap-3 md:grid-cols-2">{c.relations.map((r) => <RelationItem key={r.id} r={r} />)}</ul></Panel>}
      </div>
      <Panel title="Profil" action={<OriginBadge origin={c.origin} />}>
        <dl className="space-y-3 text-sm [&_dt]:text-muted">
          <div><dt>Bölge</dt><dd>{c.zone.name}</dd></div><div><dt>Sektör</dt><dd>{c.sector ?? 'Bilinmiyor'}</dd></div><div><dt>Faaliyet</dt><dd>{c.activityType ?? 'Bilinmiyor'}</dd></div>
          <div><dt>Konum</dt><dd>{c.facilities.some((f) => f.lat !== null) ? c.facilities[0]!.geoSource : 'Doğrulanmadı'}</dd></div>
          {c.website && <div><dt>Web sitesi</dt><dd><a href={c.website} target="_blank" rel="noreferrer noopener" className="break-all text-primary underline">{c.website}</a></dd></div>}
          {c.products.length > 0 && <div><dt>Ürünler</dt><dd>{c.products.join(', ')}</dd></div>}{c.processes.length > 0 && <div><dt>Üretim süreçleri</dt><dd>{c.processes.join(', ')}</dd></div>}
          {c.description && <div><dt>Notlar</dt><dd>{c.description}</dd></div>}{c.duplicateNote && <div><dt>Olası mükerrer kayıt</dt><dd>{c.duplicateNote}</dd></div>}
        </dl></Panel>
    </div></>}</Async>;
}
