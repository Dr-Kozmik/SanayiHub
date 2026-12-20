'use client';
import Link from 'next/link';
import { useState } from 'react';
import { MaterialPicker } from '@/components/listing-form';
import { ListingPhoto } from '@/components/listing-photo';
import { Icon } from '@/components/icons';
import { useSession } from '@/components/session';
import { Async, Badge, Button, ButtonLink, Empty, OriginBadge, PageHeader, Panel } from '@/components/ui';
import { useApi } from '@/lib/api';
import { num } from '@/lib/format';
import { purchaseCandidates } from '@/lib/purchase-candidates';
import type { Listing, Page, Ref } from '@/lib/types';

export default function PurchasePage() {
  const { zone, me } = useSession();
  return <Purchase key={zone.id} zoneId={zone.id} member={!!me.companyId} />;
}
function Purchase({ zoneId, member }: { zoneId: string; member: boolean }) {
  const [material, setMaterial] = useState<Ref | null>(null);
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ zoneId, kind: 'NEED', tradeType: 'SALE', page: String(page), pageSize: '100' });
  if (material) query.set('materialId', material.id);
  const data = useApi<Page<Listing>>('/listings?' + query);
  return <>
    <PageHeader title="Ortak Satın Alma">
      <ButtonLink href="/app/pazar?sekme=NEED" variant="secondary">Tüm talepler</ButtonLink>
      {member && <ButtonLink href={'/app/pazar/yeni?tur=NEED' + (material ? '&' + new URLSearchParams({ malzeme: material.id, malzemeAdi: material.name }) : '')}><Icon name="plus" size={16}/> Talep ekle</ButtonLink>}
    </PageHeader>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4 rounded-xl border border-line bg-white p-4">
      <div><h2 className="font-bold">Ortak ihtiyaçlar</h2><p className="mt-1 text-sm text-muted">Aynı kaynağa ihtiyaç duyan firmaları bulun ve birlikte tedarik olanaklarını inceleyin.</p></div>
      <div className="w-full sm:w-80"><MaterialPicker value={material} onChange={(m) => { setMaterial(m); setPage(1); }} /></div>
    </div>
    <Async state={data}>{p => {
      const groups = purchaseCandidates(p.items);
      return <>
        <p className="mb-3 text-sm text-muted">{num(groups.length, 0)} ortak ihtiyaç grubu · {num(p.total,0)} görünür talep · {p.items.length} kayıt bu sayfada incelendi</p>
        {groups.length === 0 ? <Panel><Empty>Bu sayfada aynı malzeme ve birim için iki farklı firmadan açık satın alma talebi bulunamadı.</Empty></Panel> :
          <ul className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">{groups.map(group => {
            const first = group.items[0]!;
            const remaining = group.items.reduce((sum, row) => sum + Math.max(0, Number(row.quantity) - Number(row.reservedQuantity)), 0);
            const qualities = Array.from(new Set(group.items.flatMap(row => row.acceptedGrades)));
            return <li key={group.key} className="overflow-hidden rounded-xl border border-line bg-white">
              <div className="relative"><ListingPhoto listing={first}/><div className="absolute left-3 top-3 flex flex-wrap gap-2"><span className="rounded-md bg-white px-2 py-1 text-xs font-semibold">{first.material.category}</span><OriginBadge origin={first.origin}/></div></div>
              <div className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-3"><h3 className="text-lg font-bold leading-snug">{first.material.name}</h3><Badge tone="blue">{group.count} firma</Badge></div>
                <div className="grid grid-cols-2 gap-3 rounded-lg bg-blue-50 p-3">
                  <div><p className="text-xs text-muted">Açık ihtiyaç toplamı</p><p className="mt-1 text-xl font-bold text-primary">{num(remaining)} <span className="text-sm">{first.unit}</span></p></div>
                  <div><p className="text-xs text-muted">Açık talepler</p><p className="mt-1 text-xl font-bold">{group.items.length}</p></div>
                </div>
                {qualities.length > 0 && <p className="text-xs text-muted">Talep edilen kalite: {qualities.join(', ')}. Ortak kalite henüz doğrulanmadı.</p>}
                <details className="border-t border-line pt-3"><summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-primary">Firma taleplerini incele <Icon name="right" size={16}/></summary>
                  <ul className="mt-2 divide-y divide-line">{group.items.map(row => <li key={row.id} className="py-2 text-sm"><Link className="font-medium text-primary hover:underline" href={'/app/pazar/' + row.id}>{row.company.name}</Link><p className="text-xs text-muted">{row.title}</p><div className="mt-1 flex flex-wrap justify-between gap-1"><span>{num(Math.max(0, Number(row.quantity)-Number(row.reservedQuantity)))} {row.unit} açık</span><span className="text-xs text-muted">{row.acceptedGrades.join(', ') || 'Kalite belirtilmemiş'}</span></div></li>)}</ul>
                </details>
                {member && <div className="[&>*]:w-full"><ButtonLink href={'/app/pazar/yeni?' + new URLSearchParams({tur:'NEED',malzeme:first.material.id,malzemeAdi:first.material.name})}>Bu malzeme için talep oluştur</ButtonLink></div>}
              </div>
            </li>;
          })}</ul>}
        {p.total > p.pageSize && <div className="mt-4 flex items-center justify-between gap-2"><Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Önceki</Button><span className="text-sm">{page} / {Math.ceil(p.total / p.pageSize)}</span><Button variant="secondary" disabled={page * p.pageSize >= p.total} onClick={() => setPage(page + 1)}>Sonraki</Button></div>}
      </>;
    }}</Async>
    <p className="mt-5 text-xs text-muted">Gruplar görünür taleplerden sayfa bazlı oluşur. Kalite ve teslim koşulları doğrulanmalı; toplamlar bağlayıcı ortak sipariş veya fiyat teklifi değildir.</p>
  </>;
}
