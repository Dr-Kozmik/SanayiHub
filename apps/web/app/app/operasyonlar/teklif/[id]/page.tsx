'use client';
import {
  BackLink,
  SectionTitle,
  SummaryBand,
  facts,
} from '@/components/detail-ui';
import Link from 'next/link';
import { use, useState, type FormEvent } from 'react';
import { useSession } from '@/components/session';
import {
  Async,
  Badge,
  Button,
  ButtonLink,
  Dialog,
  Empty,
  ErrorBox,
  Field,
  inputClass,
  OriginBadge,
  PageHeader,
  Panel,
} from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import {
  dateTime,
  LEGAL,
  money,
  num,
  OFFER,
  toMinor,
  total,
} from '@/lib/format';
import { TRADE } from '@/lib/commerce';
import {
  ShippingOptions,
  shippingOptions,
} from '@/components/shipping-options';
import type { Offer, Page } from '@/lib/types';

export default function OfferPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { me } = useSession();
  const offer = useApi<Offer>(`/offers/${id}`);
  const [dialog, setDialog] = useState<'counter' | 'ship' | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const history = useApi<Page<NonNullable<Offer['messages']>[number]>>(
    '/offers/' + id + '/messages?pageSize=25&page=' + page,
  );
  const [readPage, setReadPage] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (path: string, body: unknown) => {
    setBusy(true);
    setError('');
    try {
      await api(path, { body });
      setDialog(null);
      offer.reload();
      return true;
    } catch (e) {
      setError(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <Async state={offer}>
      {(o) => {
        const decide = (action: string, extra = {}) =>
          act(`/offers/${id}/decision`, {
            action,
            version: o.version,
            ...extra,
          });
        const name = (c: string) =>
          c === me.companyId
            ? 'Firmanız'
            : c === o.sellerId
              ? o.seller.name
              : o.buyer.name;
        const counter = (e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const p =
            o.tradeType === 'SALE' ? toMinor(String(f.get('price'))) : 0;
          if (p === null) return setError('Fiyatı 95,50 biçiminde girin');
          void decide('counter', {
            quantity: String(f.get('quantity')),
            unitPriceMinor: p,
            barterTerms: f.get('barterTerms') ?? undefined,
          });
        };
        const ship = (e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const at = (k: string) => `${f.get('date')}T${f.get(k)}:00+03:00`;
          const kg = f.get('loadKg');
          void act('/shipments', {
            agreementId: o.agreement!.id,
            ...shippingOptions(f),
            windowStart: at('from'),
            windowEnd: at('to'),
            ...(kg ? { loadKg: String(kg) } : {}),
          });
        };
        const send = async (e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (
            await act(`/offers/${id}/messages`, {
              body: String(new FormData(form).get('body')),
            })
          ) {
            form.reset();
            setPage(1);
            history.reload();
          }
        };
        return (
          <>
            <BackLink href="/app/operasyonlar">Operasyonlar</BackLink>
            <PageHeader title={o.listing.title}>
              <Badge
                tone={
                  o.status === 'ACCEPTED'
                    ? 'green'
                    : o.status === 'PENDING'
                      ? 'amber'
                      : 'gray'
                }
              >
                {OFFER[o.status]}
              </Badge>
              <OriginBadge origin={o.listing.origin} />
            </PageHeader>
            {error && !dialog && (
              <div className="mb-4">
                <ErrorBox error={error} />
              </div>
            )}
            <SummaryBand
              items={[
                {
                  title: 'Miktar',
                  icon: 'layers',
                  value: num(o.quantity) + ' ' + o.unit,
                },
                {
                  title: o.tradeType === 'SALE' ? 'Birim fiyat' : 'İşlem',
                  icon: 'chart',
                  value:
                    o.tradeType === 'SALE'
                      ? money(o.unitPriceMinor, o.currency) + ' / ' + o.unit
                      : TRADE[o.tradeType],
                },
                {
                  title: o.tradeType === 'SALE' ? 'Toplam' : 'Karşılık',
                  icon: 'network',
                  value:
                    o.tradeType === 'SALE'
                      ? total(o.unitPriceMinor, o.quantity, o.currency)
                      : o.barterTerms || TRADE[o.tradeType],
                },
              ]}
            />
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <Panel
                title={<SectionTitle icon="layers">Koşullar</SectionTitle>}
                action={<Badge>{TRADE[o.tradeType]}</Badge>}
              >
                <dl className={facts}>
                  <div>
                    <dt>Satıcı</dt>
                    <dd>{o.seller.name}</dd>
                  </div>
                  <div>
                    <dt>Alıcı</dt>
                    <dd>{o.buyer.name}</dd>
                  </div>
                  <div>
                    <dt>Yasal sınıf</dt>
                    <dd>{LEGAL[o.listing.legalClass]}</dd>
                  </div>
                  <div>
                    <dt>Son güncelleme</dt>
                    <dd>{dateTime(o.updatedAt)}</dd>
                  </div>
                </dl>
                <div className="mt-5 flex flex-wrap gap-2">
                  {o.myTurn && o.canDecide && (
                    <>
                      <Button disabled={busy} onClick={() => decide('accept')}>
                        Kabul et
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() => {
                          setError('');
                          setDialog('counter');
                        }}
                      >
                        Karşı teklif
                      </Button>
                      <Button
                        variant="danger"
                        disabled={busy}
                        onClick={() => decide('reject')}
                      >
                        Reddet
                      </Button>
                    </>
                  )}
                  {o.status === 'PENDING' && !o.myTurn && (
                    <>
                      <span className="self-center text-sm text-muted">
                        Karşı tarafın kararı bekleniyor.
                      </span>
                      {o.canDecide && (
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => decide('withdraw')}
                        >
                          Geri çek
                        </Button>
                      )}
                    </>
                  )}
                  {o.agreement && !o.agreement.shipment && o.canDecide && (
                    <Button
                      onClick={() => {
                        setError('');
                        setDialog('ship');
                      }}
                    >
                      Sevkiyat planla
                    </Button>
                  )}
                  {o.agreement?.shipment && (
                    <ButtonLink href="/app/operasyonlar?sekme=lojistik">
                      Sevkiyatı aç
                    </ButtonLink>
                  )}
                </div>
                <p className="mt-4 text-xs text-muted">
                  Platform ödeme almaz. Kabul, taraflar arası anlaşma kaydı
                  oluşturur.{' '}
                  <Link
                    href={`/app/pazar/${o.listing.id}`}
                    className="text-primary underline"
                  >
                    İlan
                  </Link>
                </p>
                <h3 className="mb-2 mt-6 border-t border-line pt-5 text-sm font-bold">
                  Teklif geçmişi
                </h3>
                <ol className="space-y-2 text-sm">
                  {o.revisions?.map((r) => (
                    <li
                      key={r.id}
                      className="flex flex-wrap justify-between gap-2 rounded-xl border-l-4 border-blue-300 bg-slate-50 p-3"
                    >
                      <span>
                        {name(r.byCompanyId)}: {num(r.quantity)} {o.unit},{' '}
                        {o.tradeType === 'SALE'
                          ? money(r.unitPriceMinor, o.currency)
                          : (r.barterTerms ?? TRADE[o.tradeType])}
                      </span>
                      <span className="text-muted">
                        {dateTime(r.createdAt)}
                      </span>
                    </li>
                  ))}
                </ol>
              </Panel>
              <Panel title={<SectionTitle icon="chat">Mesajlar</SectionTitle>}>
                <div className="mb-3 flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={history.reload}>
                    Yenile
                  </Button>
                  <ButtonLink variant="secondary" href="/app/mesajlar">
                    Görüşmeler
                  </ButtonLink>
                  <ButtonLink variant="secondary" href="/app/pazar?sekme=eslesme">
                    Eşleşmelerim
                  </ButtonLink>
                </div>
                <Async state={history}>
                  {(h) => {
                    const ids = h.items
                      .filter((m) => m.companyId !== me.companyId)
                      .map((m) => m.id);
                    const key = ids.join(',');
                    return h.items.length ? (
                      <>
                        <ul className="max-h-96 space-y-3 overflow-auto rounded-xl bg-slate-50 p-3">
                          {h.items.map((m) => (
                            <li
                              key={m.id}
                              className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.companyId === me.companyId ? 'ml-auto rounded-br-sm bg-blue-100' : 'rounded-bl-sm border border-line bg-white'}`}
                            >
                              <p className="whitespace-pre-line break-all">
                                {m.body}
                              </p>
                              <p className="mt-1 text-xs text-muted">
                                {name(m.companyId)}, {dateTime(m.createdAt)}
                              </p>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                          {page * h.pageSize < h.total && (
                            <Button
                              variant="secondary"
                              onClick={() => setPage(page + 1)}
                            >
                              Daha eski
                            </Button>
                          )}
                          {page > 1 && (
                            <Button
                              variant="secondary"
                              onClick={() => setPage(page - 1)}
                            >
                              Daha yeni
                            </Button>
                          )}
                          {!!key && (
                            <Button
                              variant="secondary"
                              disabled={busy || readPage === key}
                              onClick={async () => {
                                if (
                                  await act('/offers/' + id + '/read', {
                                    messageIds: ids,
                                  })
                                )
                                  setReadPage(key);
                              }}
                            >
                              {readPage === key
                                ? 'Okundu'
                                : 'Sayfayı okundu say'}
                            </Button>
                          )}
                        </div>
                      </>
                    ) : (
                      <Empty>Henüz mesaj yok.</Empty>
                    );
                  }}
                </Async>
                <form
                  onSubmit={send}
                  className="mt-4 flex gap-2 border-t border-line pt-4 [&_input]:min-w-0"
                >
                  <input
                    name="body"
                    required
                    maxLength={2000}
                    aria-label="Mesaj"
                    placeholder="Mesaj yazın"
                    className={inputClass}
                  />
                  <Button type="submit" disabled={busy}>
                    Gönder
                  </Button>
                </form>
              </Panel>
            </div>
            {dialog === 'counter' && (
              <Dialog title="Karşı teklif" onClose={() => setDialog(null)}>
                <form onSubmit={counter} className="space-y-4">
                  <div className="rounded-xl bg-slate-50 p-4 text-sm">
                    <p className="mb-1 text-xs text-muted">Mevcut teklif</p>
                    <b>
                      {num(o.quantity)} {o.unit} ·{' '}
                      {o.tradeType === 'SALE'
                        ? total(o.unitPriceMinor, o.quantity, o.currency)
                        : TRADE[o.tradeType]}
                    </b>
                  </div>
                  {error && <ErrorBox error={error} />}
                  <Field label={`Miktar (${o.unit})`}>
                    <input
                      name="quantity"
                      required
                      inputMode="decimal"
                      defaultValue={o.quantity}
                      className={inputClass}
                    />
                  </Field>
                  {o.tradeType === 'SALE' && (
                    <Field label={`Birim fiyat (${o.currency})`}>
                      <input
                        name="price"
                        required
                        inputMode="decimal"
                        defaultValue={(o.unitPriceMinor / 100)
                          .toFixed(2)
                          .replace('.', ',')}
                        className={inputClass}
                      />
                    </Field>
                  )}
                  {o.tradeType === 'BARTER' && (
                    <Field label="Takas karşılığı">
                      <input
                        name="barterTerms"
                        required
                        maxLength={500}
                        defaultValue={o.barterTerms ?? ''}
                        className={inputClass}
                      />
                    </Field>
                  )}
                  <Button type="submit" disabled={busy}>
                    Gönder
                  </Button>
                </form>
              </Dialog>
            )}
            {dialog === 'ship' && (
              <Dialog title="Sevkiyat planla" onClose={() => setDialog(null)}>
                <form onSubmit={ship} className="space-y-4">
                  <div className="rounded-xl bg-blue-50 p-4 text-sm">
                    <b>
                      {o.seller.name} → {o.buyer.name}
                    </b>
                    <p className="mt-1 text-muted">
                      {o.listing.title} · {num(o.quantity)} {o.unit}
                    </p>
                  </div>
                  {error && <ErrorBox error={error} />}
                  <Field label="Tarih">
                    <input
                      name="date"
                      type="date"
                      required
                      className={inputClass}
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="En erken">
                      <input
                        name="from"
                        type="time"
                        required
                        defaultValue="09:00"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="En geç">
                      <input
                        name="to"
                        type="time"
                        required
                        defaultValue="17:00"
                        className={inputClass}
                      />
                    </Field>
                  </div>
                  {!['kg', 't', 'g'].includes(o.unit) && (
                    <Field label="Yük ağırlığı (kg)">
                      <input
                        name="loadKg"
                        required
                        inputMode="decimal"
                        className={inputClass}
                      />
                    </Field>
                  )}
                  <ShippingOptions />
                  <Button type="submit" disabled={busy}>
                    Planla
                  </Button>
                </form>
              </Dialog>
            )}
          </>
        );
      }}
    </Async>
  );
}
