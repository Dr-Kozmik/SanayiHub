'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useState, type FormEvent } from 'react';
import { PrivateFiles } from '@/components/private-files';
import { TRADE, RESOURCE } from '@/lib/commerce';
import { ListingForm } from '@/components/listing-form';
import { useSession } from '@/components/session';
import { Async, Badge, Button, Checks, Dialog, Empty, ErrorBox, Field, inputClass, MatchBadge, OriginBadge, PageHeader, Panel } from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { date, LEGAL, money, num, toMinor } from '@/lib/format';
import type { Listing, Match, Offer } from '@/lib/types';

export default function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me } = useSession();
  const listing = useApi<Listing>(`/listings/${id}`);
  const matches = useApi<Match[]>(me.companyId ? `/matches?listingId=${id}` : null);
  const [dialog, setDialog] = useState<'edit' | 'offer' | null>(null);
  const [error, setError] = useState('');
  const status = async (next: 'ACTIVE' | 'CLOSED') => { setError(''); try { await api(`/listings/${id}`, { method: 'PATCH', body: { status: next } }); listing.reload(); matches.reload(); } catch (e) { setError(message(e)); } };
  return <Async state={listing}>{(l) => { const left = Number(l.quantity) - Number(l.reservedQuantity); return <>
    <PageHeader title={l.title}><Button variant="secondary" aria-pressed={!!l.saved} onClick={async () => {
      setError('');
      try { await api(`/listings/${id}/favorite`, { body: { saved: !l.saved } }); listing.reload(); } catch (e) { setError(message(e)); }
    }}>{l.saved ? 'Favorilerden çıkar' : 'Favorilere ekle'}</Button>{l.isOwn ? <>
      <Button variant="secondary" onClick={() => setDialog('edit')}>Düzenle</Button>{l.status === 'ACTIVE' ? <Button variant="danger" onClick={() => status('CLOSED')}>İlanı kapat</Button> : <Button onClick={() => status('ACTIVE')}>Yayınla</Button>}
    </> : me.companyId && l.origin !== 'RESEARCH' && left > 0 && <Button onClick={() => setDialog('offer')}>Teklif ver</Button>}</PageHeader>
    {error && <div className="mb-4"><ErrorBox error={error} /></div>}
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel title={l.kind === 'SUPPLY' ? 'Sunulan kaynak' : 'Aranan kaynak'} action={<span className="flex gap-1.5">{l.status !== 'ACTIVE' && <Badge>{l.status === 'DRAFT' ? 'Taslak' : 'Kapalı'}</Badge>}<OriginBadge origin={l.origin} /></span>}>
        <dl className="grid grid-cols-2 gap-4 text-sm [&_dt]:text-muted">
          <div><dt>Firma</dt><dd><Link className="text-primary hover:underline" href={`/app/firmalar/${l.companyId}`}>{l.company.name}</Link></dd></div><div><dt>Malzeme</dt><dd>{l.material.name}</dd></div>
          <div><dt>Kalan miktar</dt><dd>{num(left)} / {num(l.quantity)} {l.unit}</dd></div><div><dt>{TRADE[l.tradeType]}</dt><dd>{l.tradeType === 'SALE' ? money(l.unitPriceMinor, l.currency) : l.barterTerms || 'Bedelsiz'}</dd></div>
          {l.resourceType && <div><dt>Kaynak türü</dt><dd>{RESOURCE[l.resourceType]}</dd></div>}
          {l.lot && <div><dt>Lot</dt><dd>{l.lot}</dd></div>}{l.certificate && <div><dt>Sertifika beyanı</dt><dd>{l.certificate}</dd></div>}
          <div><dt>{l.kind === 'SUPPLY' ? 'Kalite' : 'Kabul edilen kalite'}</dt><dd>{(l.kind === 'SUPPLY' ? l.grade : l.acceptedGrades.join(', ')) || 'Bilinmiyor'}</dd></div>{l.kind === 'SUPPLY' && <div><dt>Yasal sınıf</dt><dd>{LEGAL[l.legalClass]}</dd></div>}
          <div><dt>Tarih aralığı</dt><dd>{l.availableFrom || l.availableUntil ? `${date(l.availableFrom) ?? 'belirsiz'} – ${date(l.availableUntil) ?? 'belirsiz'}` : 'Bilinmiyor'}</dd></div>{l.form && <div><dt>Biçim</dt><dd>{l.form}</dd></div>}
        </dl>{l.description && <p className="mt-4 whitespace-pre-line text-sm">{l.description}</p>}</Panel>
      {me.companyId && <Panel title={l.isOwn ? 'Eşleşmeler' : 'Firmanızla uyumu'}><Async state={matches}>{(list) => list.length === 0 ? <Empty>{l.isOwn ? 'Bu ilan için eşleşme yok.' : 'Yayındaki ilanlarınızla eşleşmiyor.'}</Empty> : <ul className="divide-y divide-line">{list.map((m) => { const other = m.supply.id === id ? m.need : m.supply; return <li key={m.id} className="py-3 first:pt-0"><div className="mb-2 flex items-center justify-between gap-2"><Link href={`/app/pazar/${other.id}`} className="font-medium hover:text-primary">{other.company.name}: {other.title}</Link><MatchBadge status={m.status} /></div><Checks checks={m.checks} onlyIssues={list.length > 1} /></li>; })}</ul>}</Async></Panel>}
    </div>
    {l.isOwn && <PrivateFiles purpose="LISTING" targetId={l.id} />}
    {dialog === 'edit' && <Dialog title="İlanı düzenle" onClose={() => setDialog(null)}><ListingForm listing={l} canPublish onSaved={() => { setDialog(null); listing.reload(); matches.reload(); }} /></Dialog>}
    {dialog === 'offer' && <Dialog title="Teklif ver" onClose={() => setDialog(null)}><OfferForm listing={l} left={left} /></Dialog>}
  </>; }}</Async>;
}
function OfferForm({ listing: l, left }: { listing: Listing; left: number }) {
  const router = useRouter();
  // Aynı form yeniden gönderilirse sunucu tek teklif oluşturur.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const unitPriceMinor = l.tradeType === 'SALE' ? toMinor(String(f.get('price'))) : 0;
    if (unitPriceMinor === null) return setError('Fiyatı 95,50 biçiminde girin');
    setBusy(true); setError('');
    const note = String(f.get('message')).trim();
    try { const o = await api<Offer>('/offers', { body: { listingId: l.id, quantity: String(f.get('quantity')), unitPriceMinor, ...(l.tradeType === 'BARTER' && { barterTerms: f.get('barterTerms') }), ...(note && { message: note }) }, headers: { 'Idempotency-Key': key } }); router.push(`/app/operasyonlar/teklif/${o.id}`); }
    catch (x) { setError(message(x)); setBusy(false); }
  };
  return <form onSubmit={submit} onChange={() => setKey(crypto.randomUUID())} className="space-y-4">{error && <ErrorBox error={error} />}
    <Field label={`Miktar (${l.unit})`} hint={`En fazla ${num(left)} ${l.unit}`}><input name="quantity" required inputMode="decimal" defaultValue={left} className={inputClass} /></Field>
    {l.tradeType === 'BARTER' && <Field label="Önerilen takas karşılığı"><input name="barterTerms" required maxLength={500} defaultValue={l.barterTerms ?? ''} className={inputClass} /></Field>}
    {l.tradeType === 'FREE' && <p>Bedelsiz devir</p>}
    {l.tradeType === 'SALE' && <Field label={`Birim fiyat (${l.currency} / ${l.unit})`}><input name="price" required inputMode="decimal" defaultValue={l.unitPriceMinor !== null ? (l.unitPriceMinor / 100).toFixed(2).replace('.', ',') : ''} className={inputClass} /></Field>}
    <Field label="Mesaj"><textarea name="message" rows={3} maxLength={2000} className={`${inputClass} py-2`} /></Field>
    <Button type="submit" disabled={busy}>Teklifi gönder</Button></form>;
}
