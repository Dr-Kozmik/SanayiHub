'use client';
import { useState } from 'react';
import { RelationItem } from '@/components/candidates';
import { useSession } from '@/components/session';
import { Async, Button, ButtonLink, Empty, PageHeader, Panel, Tabs } from '@/components/ui';
import { useApi } from '@/lib/api';
import type { Page, Ref, Relation } from '@/lib/types';

type Resource = 'water' | 'heat';
const searches: Record<Resource, string[]> = { water: ['Atık Su', 'Proses Suyu', 'Arıtılmış Su'], heat: ['Atık Isı', 'Proses Isısı', 'Sıcak Su', 'Buhar'] };
export default function HeatWaterPage() {
  const { zone } = useSession();
  return <Workspace key={zone.id} zoneId={zone.id} />;
}
function Workspace({ zoneId }: { zoneId: string }) {
  const [resource, setResource] = useState<Resource>('water');
  const [term, setTerm] = useState(searches.water[0]!);
  const [material, setMaterial] = useState<Ref | null>(null);
  const [page, setPage] = useState(1);
  const catalog = useApi<(Ref & { category: string })[]>('/materials?search=' + encodeURIComponent(term));
  const q = new URLSearchParams({ zoneId, page: String(page), pageSize: '18' });
  if (material) q.set('materialId', material.id);
  const candidates = useApi<Page<Relation>>(material ? '/symbiosis/opportunities?' + q : null);
  const change = (value: Resource) => { setResource(value); setTerm(searches[value][0]!); setMaterial(null); setPage(1); };
  return <>
    <PageHeader title="Isı ve Su Simbiyozu"><ButtonLink href="/app/simbiyoz" variant="secondary">Tüm simbiyoz ağı</ButtonLink></PageHeader>
    <Tabs value={resource} onChange={change} items={[[ 'water', 'Su paylaşımı' ], [ 'heat', 'Atık ısı' ]]}/>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <Panel title="Kaynak ve alıcı keşfi">
        <p className="mb-3 text-sm text-muted">Katalog ve araştırma ilişkilerini inceleyin. Gerçek debi, sıcaklık, kalite ve uygunluk henüz doğrulanmış değildir.</p>
        <div className="mb-4 flex flex-wrap gap-2">{searches[resource].map(t => <Button key={t} variant={term === t ? 'primary' : 'secondary'} aria-pressed={term === t} onClick={() => { setTerm(t); setMaterial(null); setPage(1); }}>{t}</Button>)}</div>
        <Async state={catalog}>{items => items.length ? <ul className="mb-4 divide-y divide-line">{items.map(item => <li key={item.id}><button type="button" aria-pressed={material?.id === item.id} className={'w-full rounded-md px-3 py-3 text-left text-sm hover:bg-canvas ' + (material?.id === item.id ? 'bg-blue-50 text-primary' : '')} onClick={() => { setMaterial(item); setPage(1); }}><strong>{item.name}</strong><span className="ml-2 text-muted">{item.category}</span></button></li>)}</ul> : <Empty>Bu kaynak türü için katalog kaydı bulunamadı. Yeni saha verisi gerekiyor.</Empty>}</Async>
        {material && <Async state={candidates}>{p => <>
          <p className="mb-3 text-sm font-medium">{material.name} · {p.total} araştırma adayı</p>
          {p.items.length ? <ul className="grid gap-3 md:grid-cols-2">{p.items.map(r => <li key={r.id}><RelationItem r={r}/></li>)}</ul> : <Empty>Bu kaynak için mevcut aday kayıt yok.</Empty>}
          {p.total > p.pageSize && <div className="mt-4 flex items-center justify-between"><Button variant="secondary" disabled={page === 1} onClick={() => setPage(page-1)}>Önceki</Button><span className="text-sm">{page} / {Math.ceil(p.total/p.pageSize)}</span><Button variant="secondary" disabled={page*p.pageSize >= p.total} onClick={() => setPage(page+1)}>Sonraki</Button></div>}
        </>}</Async>}
      </Panel>
      <Panel title="Doğrulanması gerekenler">
        <ul className="space-y-3 text-sm text-muted">
          {(resource === 'water' ? ['Debi ve süreklilik', 'Su kalitesi ve analiz raporu', 'Arıtma ve kullanım gereksinimleri', 'Tesis konumu ve altyapı'] : ['Giriş-çıkış sıcaklıkları', 'Isı taşıyıcı akışkan ve debi', 'Isı ihtiyacı ve çalışma saatleri', 'Mesafe, kayıplar ve transfer altyapısı']).map(item => <li key={item} className="border-b border-line pb-2">{item}</li>)}
        </ul>
        <p className="mt-4 text-sm text-muted">Keşif sürümü; mühendislik fizibilitesi veya gerçek transfer onayı vermez.</p>
      </Panel>
    </div>
  </>;
}
