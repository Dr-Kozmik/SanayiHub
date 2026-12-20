'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { Icon } from '@/components/icons';
import { CompanyGraph } from '@/components/company-graph';
import { useSession } from '@/components/session';
import {
  Async,
  Button,
  Empty,
  inputClass,
  OriginBadge,
  Panel,
} from '@/components/ui';
import { useApi } from '@/lib/api';
import type { Origin, Page } from '@/lib/types';

type Row = {
  id: string;
  name: string;
  sector: string | null;
  activityType: string | null;
  origin: Origin;
  hasLocation: boolean;
  relationCount: number;
};
export default function Companies() {
  const { zone } = useSession();
  return (
    <Suspense>
      <List key={zone.id} zoneId={zone.id} />
    </Suspense>
  );
}
function List({ zoneId }: { zoneId: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const view = params.has('sektor') || params.get('gorunum') === 'liste' ? 'list' : 'graph';
  const setView = (next: 'graph' | 'list') => router.replace(next === 'list' ? '/app/firmalar?gorunum=liste' : '/app/firmalar');
  const [q, setQ] = useState({
    search: '',
    sector: params.get('sektor') ?? '',
    page: 1,
  });
  const sectors = useApi<{ sector: string; count: number }[]>(
    `/zones/${zoneId}/sectors`,
  );
  const query = new URLSearchParams({
    zoneId,
    page: String(q.page),
    pageSize: '25',
    ...(q.search && { search: q.search }),
    ...(q.sector && { sector: q.sector }),
  });
  const list = useApi<Page<Row>>(
    view === 'list' ? `/companies?${query}` : null,
  );
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setQ({
      ...q,
      search: String(new FormData(e.currentTarget).get('search')).trim(),
      page: 1,
    });
  };
  return (
    <>
      <h1 className="sr-only">Firma Ağı</h1>
      <CompanyGraph zoneId={zoneId} />
      <button
        type="button"
        title="Firma dizini"
        aria-label="Firma dizini"
        aria-expanded={view === 'list'}
        onClick={() => setView(view === 'list' ? 'graph' : 'list')}
        className="absolute top-4 left-16 z-10 grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-ink shadow-sm hover:bg-slate-100"
      >
        <Icon name="layers" size={18} />
      </button>
      {view === 'list' && (
        <div className="absolute inset-0 z-20 overflow-auto bg-black/40 p-3 backdrop-blur-sm sm:p-6">
          <Panel
            className="mx-auto max-w-4xl"
            title="Firmalar"
            action={
              <button
                aria-label="Dizini kapat"
                onClick={() => setView('graph')}
                className="p-2"
              >
                <Icon name="close" />
              </button>
            }
          >
            <form
              onSubmit={submit}
              className="mb-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                name="search"
                aria-label="Firma ara"
                placeholder="Firma adı"
                maxLength={100}
                className={inputClass}
              />
              <select
                aria-label="Sektör"
                value={q.sector}
                onChange={(e) =>
                  setQ({ ...q, sector: e.target.value, page: 1 })
                }
                className={`${inputClass} sm:max-w-64`}
              >
                <option value="">Tüm sektörler</option>
                {q.sector &&
                  !sectors.data?.some((s) => s.sector === q.sector) && (
                    <option>{q.sector}</option>
                  )}
                {sectors.data?.map((s) => (
                  <option key={s.sector} value={s.sector}>
                    {s.sector} ({s.count})
                  </option>
                ))}
              </select>
              <Button type="submit">Ara</Button>
            </form>
            <Async state={list}>
              {(p) =>
                p.items.length === 0 ? (
                  <Empty>Kriterinize uyan firma yok.</Empty>
                ) : (
                  <>
                    <p className="mb-1 text-sm text-muted">{p.total} firma</p>
                    <ul className="divide-y divide-line">
                      {p.items.map((c) => (
                        <li key={c.id}>
                          <Link
                            href={`/app/firmalar/${c.id}`}
                            className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:text-primary"
                          >
                            <span className="min-w-0 flex-1 basis-60 font-medium">
                              {c.name}
                            </span>
                            <span className="basis-40 text-sm text-muted">
                              {c.sector ?? 'Sektör bilinmiyor'}
                            </span>
                            <span className="basis-32 text-sm text-muted">
                              {c.relationCount > 0
                                ? `${c.relationCount} aday ilişki`
                                : ''}
                            </span>
                            <OriginBadge origin={c.origin} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex items-center justify-between text-sm">
                      <Button
                        variant="secondary"
                        disabled={p.page === 1}
                        onClick={() => setQ({ ...q, page: q.page - 1 })}
                      >
                        Önceki
                      </Button>
                      <span>
                        {p.page} / {Math.ceil(p.total / p.pageSize)}
                      </span>
                      <Button
                        variant="secondary"
                        disabled={p.page * p.pageSize >= p.total}
                        onClick={() => setQ({ ...q, page: q.page + 1 })}
                      >
                        Sonraki
                      </Button>
                    </div>
                  </>
                )
              }
            </Async>
          </Panel>
        </div>
      )}
    </>
  );
}
