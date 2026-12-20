'use client';
import Link from 'next/link';
import { useState } from 'react';
import { MaterialPicker } from '@/components/listing-form';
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
      {member && <ButtonLink href={'/app/pazar/yeni?tur=NEED' + (material ? '&' + new URLSearchParams({ malzeme: material.id, malzemeAdi: material.name }) : '')}>Talep ekle</ButtonLink>}
    </PageHeader>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <Panel title="Ortak ihtiyaç adayları">
        <div className="mb-4 max-w-md"><MaterialPicker value={material} onChange={(m) => { setMaterial(m); setPage(1); }} /></div>
        <Async state={data}>{p => {
          const groups = purchaseCandidates(p.items);
          return <>
            <p className="mb-3 text-sm text-muted">{num(p.total)} görünür talep · {p.items.length} kayıt bu sayfada incelendi. Gruplar sayfa bazlıdır.</p>
            {groups.length === 0 ? <Empty>Bu sayfada aynı malzeme ve birim için iki farklı firmadan açık satın alma talebi bulunamadı.</Empty> :
              <ul className="space-y-3">{groups.map(group => {
                const first = group.items[0]!;
                return <li key={group.key} className="rounded-xl border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{first.material.name}</h3><Badge tone="blue">{group.count} firma</Badge><OriginBadge origin={first.origin}/></div>
                  <p className="mb-2 text-sm text-muted">Birim: {first.unit} · {group.items.length} açık talep</p>
                  <ul className="divide-y divide-line">{group.items.map(row => <li key={row.id} className="flex flex-wrap items-center gap-2 py-2 text-sm"><Link className="min-w-0 flex-1 font-medium text-primary hover:underline" href={'/app/pazar/' + row.id}>{row.company.name} — {row.title}</Link><span>{row.quantity} {row.unit} (toplam talep)</span></li>)}</ul>
                </li>;
              })}</ul>}
            {p.total > p.pageSize && <div className="mt-4 flex items-center justify-between gap-2"><Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Önceki</Button><span className="text-sm">{page} / {Math.ceil(p.total / p.pageSize)}</span><Button variant="secondary" disabled={page * p.pageSize >= p.total} onClick={() => setPage(page + 1)}>Sonraki</Button></div>}
          </>;
        }}</Async>
      </Panel>
      <Panel title="Nasıl çalışır?">
        <ol className="list-decimal space-y-3 pl-5 text-sm text-muted">
          <li>İhtiyacınızı kaynak pazarında talep olarak ekleyin.</li>
          <li>Aynı malzemeyi isteyen firmaları karşılaştırın.</li>
          <li>Kalite, tarih ve teslim koşullarını firma ile doğrulayın.</li>
        </ol>
        <p className="mt-4 border-t border-line pt-3 text-sm text-muted">Keşif sürümü. Ortak sipariş, katılım sözleşmesi ve bağlayıcı toplu fiyatlandırma henüz desteklenmiyor.</p>
      </Panel>
    </div>
  </>;
}
