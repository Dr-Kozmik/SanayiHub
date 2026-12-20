'use client';
import { ActivityPreview } from '@/components/activity-preview';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { Icon } from '@/components/icons';
import { ListingPhoto } from '@/components/listing-photo';
import { Score } from '@/components/candidates';
import { useSession } from '@/components/session';
import {
  Async,
  Badge,
  Button,
  ButtonLink,
  Checks,
  Empty,
  ErrorBox,
  inputClass,
  MatchBadge,
  OriginBadge,
  PageHeader,
  Panel,
  Tabs,
} from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { TRADE, RESOURCE } from '@/lib/commerce';
import { distance, money, num } from '@/lib/format';
import type { Listing, Match, Page } from '@/lib/types';

type Tab = 'SUPPLY' | 'NEED' | 'eslesme' | 'benim' | 'favori';
export default function Market() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
function Content() {
  const { me, zone } = useSession();
  const start = useSearchParams().get('sekme');
  const router = useRouter();
  const tab: Tab = start === 'NEED' || start === 'favori' || (me.companyId && (start === 'eslesme' || start === 'benim')) ? start : 'SUPPLY';
  const setTab = (value: Tab) => router.replace('/app/pazar?sekme=' + value);
  return (
    <>
      <PageHeader title={tab === "NEED" ? "İhtiyaç ve Talepler" : "Kaynak Pazarı"}>
        {me.companyId && (
          <ButtonLink href="/app/pazar/yeni">
            <Icon name="plus" size={16} />
            İlan ekle
          </ButtonLink>
        )}
      </PageHeader>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          ['SUPPLY', 'Sunulan kaynaklar'],
          ['NEED', 'Talepler'],
          ['favori', 'Favoriler'],
          ...(me.companyId
            ? ([
                ['eslesme', 'Eşleşmelerim'],
                ['benim', 'İlanlarım'],
              ] as [Tab, string][])
            : []),
        ]}
      />
      {tab === 'eslesme' ? (
        <Matches companyId={me.companyId!} />
      ) : (
        <Listings
          key={tab + zone.id}
          query={
            tab === 'benim'
              ? 'mine=true'
              : tab === 'favori'
                ? 'saved=true'
                : `kind=${tab}&zoneId=${zone.id}`
          }
          mine={tab === 'benim'}
        />
      )}
    </>
  );
}
const STATUS = { DRAFT: 'Taslak', ACTIVE: 'Yayında', CLOSED: 'Kapalı' };
function Listings({ query, mine }: { query: string; mine: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const list = useApi<Page<Listing>>(
    `/listings?${query}&page=${page}&${search}`,
  );
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(1);
    const params = new URLSearchParams();
    new FormData(e.currentTarget).forEach((value, key) => {
      const v = String(value).trim();
      if (v) params.set(key, key === 'maxTry' ? String(Number(v) * 100) : v);
    });
    setSearch(params.toString());
  };
  return (
    <>
      <form
        onSubmit={submit}
        className="mb-5 rounded-2xl border border-line bg-white p-3"
      >
        <div className="flex flex-wrap gap-2">
          <label className="flex min-h-11 min-w-40 flex-1 items-center gap-3 rounded-xl bg-slate-50 px-3 text-muted">
            <Icon name="search" size={18} />
            <input
              name="search"
              aria-label="İlan ara"
              placeholder="Malzeme veya ilan başlığı ara"
              maxLength={100}
              className="min-w-0 flex-1 text-sm text-ink"
            />
          </label>
          <Button
            variant="secondary"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <Icon name="layers" size={16} />
            Filtreler
          </Button>
          <Button type="submit">Ara</Button>
          {(expanded || search) && (
            <Button
              variant="secondary"
              type="reset"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
            >
              Temizle
            </Button>
          )}
        </div>
        <div hidden={!expanded}>
          <div className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2 xl:grid-cols-4">
            <select
              className={inputClass}
              name="resourceType"
              aria-label="Kaynak türü"
            >
              <option value="">Tüm kaynaklar</option>
              {Object.entries(RESOURCE).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
            <select className={inputClass} name="tradeType" aria-label="İşlem">
              <option value="">Tüm işlemler</option>
              {Object.entries(TRADE).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              className={inputClass}
              name="sector"
              aria-label="Sektör"
              placeholder="Sektör"
              maxLength={100}
            />
            <input
              className={inputClass}
              name="grade"
              aria-label="Kalite"
              placeholder="Kalite"
              maxLength={60}
            />
            <select
              className={inputClass}
              name="origin"
              aria-label="Veri kaynağı"
            >
              <option value="">Tüm kaynaklar ve demo</option>
              <option value="USER">Firma beyanı</option>
              <option value="RESEARCH">Araştırma</option>
              <option value="DEMO">Simülasyon</option>
            </select>
            <input
              className={inputClass}
              name="maxTry"
              type="number"
              min="1"
              max="20000000"
              placeholder="En çok ₺ / birim"
              aria-label="En yüksek birim fiyatı (TL)"
            />
            <input
              className={inputClass}
              name="available"
              type="date"
              aria-label="Uygunluk tarihi"
            />
          </div>
        </div>
      </form>
      <Async state={list}>
        {(p) =>
          p.items.length === 0 ? (
            <Panel>
              <Empty>
                {search ? 'Aramanıza uyan ilan yok.' : 'Bu bölümde ilan yok.'}
              </Empty>
              {!search && (mine || query === 'saved=true') && <MarketSuggestions />}
            </Panel>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted">{num(p.total, 0)} ilan · {p.items.length} bu sayfada</p>
              <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {p.items.map((l) => (
                  <li key={l.id}>
                    <Link
                      href={`/app/pazar/${l.id}`}
                      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:border-blue-300 hover:shadow-md"
                    >
                      <div className="relative overflow-hidden">
                        <div className="transition-transform duration-300 motion-safe:group-hover:scale-105">
                          <ListingPhoto listing={l} />
                        </div>
                        <div className="absolute top-3 left-3 flex gap-2">
                          <span className="rounded-md bg-white px-2 py-1 text-xs font-semibold">
                            {l.resourceType
                              ? RESOURCE[l.resourceType]
                              : l.material.category}
                          </span>
                          {mine && (
                            <Badge
                              tone={l.status === 'ACTIVE' ? 'green' : 'gray'}
                            >
                              {STATUS[l.status]}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted">
                          <span>{l.company.name}</span>
                          <OriginBadge origin={l.origin} />
                        </div>
                        <h2 className="font-bold leading-snug group-hover:text-primary">
                          {l.title}
                        </h2>
                        <p className="mt-1 mb-4 text-xs text-muted">
                          {l.material.name}
                          {l.grade && ' · ' + l.grade}
                          {l.kind === 'NEED' && l.acceptedGrades.length > 0 && ' · ' + l.acceptedGrades.join(', ')}
                        </p>
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                          <span className="text-sm font-semibold">
                            {num(
                              Number(l.quantity) - Number(l.reservedQuantity),
                            )}{' '}
                            {l.unit}
                          </span>
                          <span className="font-bold text-primary">
                            {l.tradeType !== 'SALE' ? (
                              TRADE[l.tradeType]
                            ) : l.unitPriceMinor !== null ? (
                              <>
                                {money(l.unitPriceMinor, l.currency)}{' '}
                                <small className="font-medium text-muted">
                                  / {l.unit}
                                </small>
                              </>
                            ) : (
                              'Fiyat belirtilmedi'
                            )}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              {p.total > p.pageSize && (
                <div className="mt-4 flex justify-between">
                  <Button
                    variant="secondary"
                    disabled={page === 1}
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
              )}
            </>
          )
        }
      </Async>
    </>
  );
}
function Matches({ companyId }: { companyId: string }) {
  const matches = useApi<Match[]>('/matches');
  const [error, setError] = useState('');
  const rate = async (id: string, useful: boolean) => {
    setError('');
    try {
      await api(`/matches/${id}/feedback`, { body: { useful } });
      matches.reload();
    } catch (e) {
      setError(message(e));
    }
  };
  return (
    <>
      {error && <ErrorBox error={error} />}
      <Async state={matches}>
        {(list) =>
          list.length === 0 ? (
            <Panel>
              <Empty>Yayındaki ilanlarınız için eşleşme bulunamadı.</Empty>
              <ActivityPreview section="matches" />
            </Panel>
          ) : (
            <ul className="space-y-3">
              {list.map((m) => {
                const [own, other] =
                  m.supply.companyId === companyId
                    ? [m.supply, m.need]
                    : [m.need, m.supply];
                return (
                  <li
                    key={m.id}
                    className="grid gap-5 rounded-2xl border border-line bg-white p-5 shadow-sm xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_210px]"
                  >
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-primary">
                        <Icon name="network" size={16} />
                        Eşleşen ilan
                      </span>
                      <Link
                        className="block text-lg font-bold hover:text-primary"
                        href={`/app/pazar/${other.id}`}
                      >
                        {other.title}
                      </Link>
                      <p className="text-sm text-muted">
                        {other.company.name}, {distance(m.distanceM)}
                      </p>
                      <p className="mt-1 text-sm">
                        {num(other.quantity)} {other.unit}. İlanınız:{' '}
                        {own.title}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <MatchBadge status={m.status} />
                        <OriginBadge origin={other.origin} />
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-4">
                      <Checks checks={m.checks} />
                    </div>
                    <div className="space-y-2">
                      {m.status !== 'REJECTED' && (
                        <Score score={m.score} components={m.components} />
                      )}
                      <p className="text-sm text-muted">
                        Öneri işinize yaradı mı?
                      </p>
                      <div className="flex gap-2">
                        <Button
                          variant={
                            m.feedback?.useful === true
                              ? 'primary'
                              : 'secondary'
                          }
                          aria-pressed={m.feedback?.useful === true}
                          onClick={() => rate(m.id, true)}
                        >
                          Evet
                        </Button>
                        <Button
                          variant={
                            m.feedback?.useful === false
                              ? 'primary'
                              : 'secondary'
                          }
                          aria-pressed={m.feedback?.useful === false}
                          onClick={() => rate(m.id, false)}
                        >
                          Hayır
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Async>
    </>
  );
}

function MarketSuggestions() {
  const { zone } = useSession();
  const data = useApi<Page<Listing>>(`/listings?zoneId=${zone.id}&kind=SUPPLY&pageSize=3`);
  return <Async state={data}>{({items}) => items.length ? <>
    <h2 className="mb-3 font-semibold">Pazardan öne çıkanlar</h2>
    <div className="grid gap-4 sm:grid-cols-3">
      {items.map(l => <Link key={l.id} href={'/app/pazar/'+l.id} className="overflow-hidden rounded-xl border border-line hover:shadow-md">
        <ListingPhoto listing={l} />
        <div className="flex items-center justify-between gap-2 p-3 text-sm font-bold">{l.title}<OriginBadge origin={l.origin}/></div>
      </Link>)}
    </div>
  </> : null}</Async>;
}
