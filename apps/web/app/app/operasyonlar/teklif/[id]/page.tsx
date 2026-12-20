'use client';
import Link from 'next/link';
import { use, useState, type FormEvent } from 'react';
import { useSession } from '@/components/session';
import { Async, Badge, Button, ButtonLink, Dialog, Empty, ErrorBox, Field, inputClass, OriginBadge, PageHeader, Panel } from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { dateTime, LEGAL, money, num, OFFER, toMinor, total } from '@/lib/format';
import type { Offer } from '@/lib/types';

export default function OfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me } = useSession();
  const offer = useApi<Offer>(`/offers/${id}`);
  const [dialog, setDialog] = useState<'counter' | 'ship' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (path: string, body: unknown) => { setBusy(true); setError(''); try { await api(path, { body }); setDialog(null); offer.reload(); return true; } catch (e) { setError(message(e)); return false; } finally { setBusy(false); } };
  return <Async state={offer}>{(o) => {
    const decide = (action: string, extra = {}) => act(`/offers/${id}/decision`, { action, version: o.version, ...extra });
    const name = (c: string) => (c === me.companyId ? 'Firmanız' : c === o.sellerId ? o.seller.name : o.buyer.name);
    const counter = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const p = toMinor(String(f.get('price'))); if (p === null) return setError('Fiyatı 95,50 biçiminde girin'); void decide('counter', { quantity: String(f.get('quantity')), unitPriceMinor: p }); };
    const ship = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const at = (k: string) => `${f.get('date')}T${f.get(k)}:00+03:00`; const kg = f.get('loadKg'); void act('/shipments', { agreementId: o.agreement!.id, windowStart: at('from'), windowEnd: at('to'), ...(kg ? { loadKg: String(kg) } : {}) }); };
    const send = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget; if (await act(`/offers/${id}/messages`, { body: String(new FormData(form).get('body')) })) form.reset(); };
    return <>
      <PageHeader title={o.listing.title}><Badge tone={o.status === 'ACCEPTED' ? 'green' : o.status === 'PENDING' ? 'amber' : 'gray'}>{OFFER[o.status]}</Badge><OriginBadge origin={o.listing.origin} /></PageHeader>
      {error && !dialog && <div className="mb-4"><ErrorBox error={error} /></div>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Koşullar">
          <dl className="grid grid-cols-2 gap-4 text-sm [&_dt]:text-muted"><div><dt>Satıcı</dt><dd>{o.seller.name}</dd></div><div><dt>Alıcı</dt><dd>{o.buyer.name}</dd></div><div><dt>Miktar</dt><dd>{num(o.quantity)} {o.unit}</dd></div><div><dt>Birim fiyat</dt><dd>{money(o.unitPriceMinor, o.currency)}</dd></div><div><dt>Toplam</dt><dd className="text-lg font-bold">{total(o.unitPriceMinor, o.quantity, o.currency)}</dd></div><div><dt>Yasal sınıf</dt><dd>{LEGAL[o.listing.legalClass]}</dd></div></dl>
          <div className="mt-5 flex flex-wrap gap-2">
            {o.myTurn && o.canDecide && <><Button disabled={busy} onClick={() => decide('accept')}>Kabul et</Button><Button variant="secondary" disabled={busy} onClick={() => { setError(''); setDialog('counter'); }}>Karşı teklif</Button><Button variant="danger" disabled={busy} onClick={() => decide('reject')}>Reddet</Button></>}
            {o.status === 'PENDING' && !o.myTurn && <><span className="self-center text-sm text-muted">Karşı tarafın kararı bekleniyor.</span>{o.canDecide && <Button variant="secondary" disabled={busy} onClick={() => decide('withdraw')}>Geri çek</Button>}</>}
            {o.agreement && !o.agreement.shipment && o.canDecide && <Button onClick={() => { setError(''); setDialog('ship'); }}>Sevkiyat planla</Button>}{o.agreement?.shipment && <ButtonLink href="/app/operasyonlar?sekme=lojistik">Sevkiyatı aç</ButtonLink>}
          </div>
          <p className="mt-4 text-xs text-muted">Platform ödeme almaz. Kabul, taraflar arası anlaşma kaydı oluşturur. <Link href={`/app/pazar/${o.listing.id}`} className="text-primary underline">İlan</Link></p>
          <h3 className="mb-1 mt-5 text-sm font-semibold">Teklif geçmişi</h3><ol className="divide-y divide-line text-sm">{o.revisions?.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{name(r.byCompanyId)}: {num(r.quantity)} {o.unit}, {money(r.unitPriceMinor, o.currency)}</span><span className="text-muted">{dateTime(r.createdAt)}</span></li>)}</ol></Panel>
        <Panel title="Mesajlar">{o.messages?.length ? <ul className="max-h-96 space-y-3 overflow-auto">{o.messages.map((m) => <li key={m.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.companyId === me.companyId ? 'ml-auto bg-blue-50' : 'bg-canvas'}`}><p className="whitespace-pre-line break-words">{m.body}</p><p className="mt-1 text-xs text-muted">{name(m.companyId)}, {dateTime(m.createdAt)}</p></li>)}</ul> : <Empty>Henüz mesaj yok.</Empty>}
          <form onSubmit={send} className="mt-4 flex gap-2"><input name="body" required maxLength={2000} aria-label="Mesaj" placeholder="Mesaj yazın" className={inputClass} /><Button type="submit" disabled={busy}>Gönder</Button></form></Panel>
      </div>
      {dialog === 'counter' && <Dialog title="Karşı teklif" onClose={() => setDialog(null)}><form onSubmit={counter} className="space-y-4">{error && <ErrorBox error={error} />}<Field label={`Miktar (${o.unit})`}><input name="quantity" required inputMode="decimal" defaultValue={o.quantity} className={inputClass} /></Field><Field label={`Birim fiyat (${o.currency})`}><input name="price" required inputMode="decimal" defaultValue={(o.unitPriceMinor / 100).toFixed(2).replace('.', ',')} className={inputClass} /></Field><Button type="submit" disabled={busy}>Gönder</Button></form></Dialog>}
      {dialog === 'ship' && <Dialog title="Sevkiyat planla" onClose={() => setDialog(null)}><form onSubmit={ship} className="space-y-4">{error && <ErrorBox error={error} />}<Field label="Tarih"><input name="date" type="date" required className={inputClass} /></Field><div className="grid grid-cols-2 gap-3"><Field label="En erken"><input name="from" type="time" required defaultValue="09:00" className={inputClass} /></Field><Field label="En geç"><input name="to" type="time" required defaultValue="17:00" className={inputClass} /></Field></div>{!['kg', 't', 'g'].includes(o.unit) && <Field label="Yük ağırlığı (kg)"><input name="loadKg" required inputMode="decimal" className={inputClass} /></Field>}<Button type="submit" disabled={busy}>Planla</Button></form></Dialog>}
    </>; }}</Async>;
}
