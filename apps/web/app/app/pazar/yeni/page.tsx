'use client';
import { BackLink } from '@/components/detail-ui';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ListingForm } from '@/components/listing-form';
import { useSession } from '@/components/session';
import { Empty, PageHeader, Panel } from '@/components/ui';
function Content() {
  const p = useSearchParams();
  const { me } = useSession();
  if (!me.companyId)
    return <Empty>İlan eklemek için firma üyeliği gerekir.</Empty>;
  const [id, name] = [p.get('malzeme'), p.get('malzemeAdi')];
  return (
    <Panel className="mx-auto max-w-5xl">
      <ListingForm
        canPublish={me.company?.status === 'ACTIVE'}
        preset={{
          kind: p.get('tur') === 'NEED' ? 'NEED' : 'SUPPLY',
          material: id && name ? { id, name } : undefined,
          title: p.get('baslik') ?? undefined,
          quantity: p.get('miktar') ?? undefined,
          unit: p.get('birim') ?? undefined,
        }}
      />
    </Panel>
  );
}
export default function NewListing() {
  return (
    <div className="mx-auto max-w-5xl">
      <BackLink href="/app/pazar">Kaynak Pazarı</BackLink>
      <PageHeader title="Yeni ilan" />
      <Suspense>
        <Content />
      </Suspense>
    </div>
  );
}
