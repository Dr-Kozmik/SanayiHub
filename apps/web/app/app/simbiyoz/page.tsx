'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { RelationItem } from '@/components/candidates';
import { MaterialPicker } from '@/components/listing-form';
import { useSession } from '@/components/session';
import {
  Async,
  Button,
  ButtonLink,
  Empty,
  PageHeader,
  Panel,
} from '@/components/ui';
import { useApi } from '@/lib/api';
import { isId } from '@/lib/assistant';
import { num } from '@/lib/format';
import type { Page, Ref, Relation } from '@/lib/types';

export default function Opportunities() {
  const { zone } = useSession();
  return (
    <Suspense>
      <Graph key={zone.id} zoneId={zone.id} />
    </Suspense>
  );
}
function Graph({ zoneId }: { zoneId: string }) {
  const companyId = useSearchParams().get('firma');
  const [material, setMaterial] = useState<Ref | null>(null);
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({
    zoneId,
    page: String(page),
    pageSize: '18',
  });
  if (isId(companyId)) query.set('companyId', companyId);
  if (material) query.set('materialId', material.id);
  const data = useApi<Page<Relation>>('/symbiosis/opportunities?' + query);
  return (
    <>
      <PageHeader title="Simbiyoz ağı">
        <ButtonLink
          variant="secondary"
          href={isId(companyId) ? '/app/simbiyoz' : '/app/firmalar'}
        >
          {isId(companyId) ? 'Firma filtresini kaldır' : 'Firma ağı'}
        </ButtonLink>
      </PageHeader>
      <Panel title="Olası kaynak aktarımları">
        <p className="mb-3 text-sm text-muted">
          Araştırma adayları ve aynı malzemeyi kullanan girdi ve çıktı çiftleri
          listelenir. Güncel miktar, kalite, yasal sınıf, taşıma koşulları ve
          tarafların ilgisi ayrıca doğrulanmalıdır.
        </p>
        <div className="mb-4 max-w-md">
          <MaterialPicker
            value={material}
            onChange={(m) => {
              setMaterial(m);
              setPage(1);
            }}
          />
        </div>
        <Async state={data}>
          {(p) =>
            p.total ? (
              <>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                  <strong className="mr-auto">
                    {num(p.total)} aday · {p.page} /{' '}
                    {Math.ceil(p.total / p.pageSize)}
                  </strong>
                  <Button
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Önceki
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={page * p.pageSize >= p.total}
                    onClick={() => setPage(page + 1)}
                  >
                    Sonraki
                  </Button>
                </div>
                <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                  {p.items.map((r) => (
                    <RelationItem key={r.id} r={r} />
                  ))}
                </ul>
              </>
            ) : (
              <Empty>Bu kapsamda aday bulunamadı.</Empty>
            )
          }
        </Async>
      </Panel>
    </>
  );
}
