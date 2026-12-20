'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import {PrivateFiles} from '@/components/private-files';
import {TRADE,VEHICLE} from '@/lib/commerce';
import { CapacityBoard } from '@/components/capacity-board';
import { useSession } from '@/components/session';
import { Async, Badge, Button, Dialog, Empty, ErrorBox, Field, inputClass, Loading, OriginBadge, PageHeader, Panel, Tabs } from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { dateTime, distance, money, num, OFFER, SHIPMENT, total } from '@/lib/format';
import type { Offer, Shipment } from '@/lib/types';

export default function Operations() { return <Suspense><Content /></Suspense>; }
function Content() {
  const { me, zone } = useSession();
  const start = useSearchParams().get('sekme');
  const [tab, setTab] = useState<'teklif' | 'lojistik' | 'ortak' | 'kapasite'>(start === 'lojistik' || start === 'kapasite' ? start : me.specialty==='LOGISTICS'?'lojistik':'teklif');
  if (!me.companyId) return <><PageHeader title="Operasyonlar" /><Groups zoneId={zone.id} /></>;
  return <><PageHeader title="Operasyonlar" /><Tabs value={tab} onChange={setTab} items={[['teklif', 'Teklifler'], ['lojistik', 'Lojistik'], ['ortak', 'Ortak sevkiyat'], ['kapasite', 'Ortak kapasite']]} />{tab === 'teklif' ? <Offers companyId={me.companyId} /> : tab === 'lojistik' ? <Shipments companyId={me.companyId} /> : tab === 'ortak' ? <Groups zoneId={zone.id} /> : <CapacityBoard key={zone.id} zoneId={zone.id} companyId={me.companyId} canEdit={me.isCompanyAdmin && me.company?.status === 'ACTIVE'} />}</>;
}
function Offers({ companyId }: { companyId: string }) {
  const offers = useApi<Offer[]>('/offers');
  return <Async state={offers}>{(list) => <Panel>{list.length === 0 ? <Empty>Henüz teklif yok. Kaynak Pazarı&apos;ndaki bir ilana teklif verebilirsiniz.</Empty> : <ul className="divide-y divide-line">{list.map((o) => <li key={o.id}><Link href={`/app/operasyonlar/teklif/${o.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-3 text-sm hover:text-primary"><span className="flex-1 basis-60"><span className="block font-medium">{o.listing.title}</span><span className="text-muted">{o.sellerId === companyId ? `Alıcı: ${o.buyer.name}` : `Satıcı: ${o.seller.name}`}</span></span><span className="basis-28">{num(o.quantity)} {o.unit}</span><span className="basis-32 font-medium">{o.tradeType==='SALE'?total(o.unitPriceMinor, o.quantity, o.currency):TRADE[o.tradeType]}</span><Badge tone={o.myTurn ? 'amber' : o.status === 'ACCEPTED' ? 'green' : 'gray'}>{o.myTurn ? 'Kararınız bekleniyor' : OFFER[o.status]}</Badge></Link></li>)}</ul>}</Panel>}</Async>;
}
interface Quotes { note: string; items: { carrierId: string; name: string; vehicle: string; capacityKg: number; fits: boolean; quoteMinor: number; currency: string; origin: 'DEMO'; authorizedNote: string | null }[] }
function Shipments({ companyId }: { companyId: string }) {
  const {me}=useSession();
  const [files,setFiles]=useState<string|null>(null);
  const shipments = useApi<Shipment[]>('/shipments');
  const [open, setOpen] = useState<{ s: Shipment; action: 'confirm' | 'pickup' | 'deliver' | 'cancel' } | null>(null);
  const done = () => { setOpen(null); shipments.reload(); };
  return <Async state={shipments}>{(list) => <>{list.length === 0 ? <Panel><Empty>Sevkiyat yok. Kabul edilen bir teklifin sayfasından sevkiyat planlayabilirsiniz.</Empty></Panel> : <ul className="space-y-3">{list.map((s) => { const { offer } = s.agreement; return (
    <li key={s.id} className="rounded-xl border border-line bg-white p-4 text-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><Link href={`/app/operasyonlar/teklif/${offer.id}`} className="font-semibold hover:text-primary">{offer.listing.title}</Link><p className="mt-1">{s.from.name} → {s.to.name}</p></div><div className="flex gap-1.5"><Badge tone={s.status === 'DELIVERED' ? 'green' : s.status === 'CANCELLED' ? 'red' : 'blue'}>{SHIPMENT[s.status]}</Badge><OriginBadge origin={offer.listing.origin} /></div></div>
      <p className="mt-2 text-muted">{num(s.loadKg)} kg · {distance(s.distanceM)} · {dateTime(s.windowStart)} – {dateTime(s.windowEnd)}{s.carrier && ` · ${s.carrier.name} (${s.carrier.vehicle}), tahmini ${money(s.quoteMinor, s.currency)}`}</p>
      <div className="mt-2 space-y-1 break-words text-xs text-muted">
        <p>{VEHICLE[s.vehicleMode]} {s.vehicleLabel} {s.capacityKg&&' · '+num(s.capacityKg)+' kg kapasite'} {s.quoteValidUntil&&' · Örnek tarife sonu '+dateTime(s.quoteValidUntil)}</p>
        <p>{s.cargoClass??'Yük sınıfı bilinmiyor'} {s.volumeM3&&' · '+num(s.volumeM3)+' m³'} {s.forklift===null?'':s.forklift?' · Forklift gerekli':' · Forklift gereksiz'} {s.requirements}</p>
        {s.permitNote&&<p>İzin beyanı · {s.permitNote}</p>}
        <p>Gerçek taşıma başlatılmaz. Örnek firmalar dışında yalnız planlama ve iptal mümkündür.</p>
      </div>
      <button type="button" className="min-h-10 font-semibold text-primary" aria-expanded={files===s.id} onClick={()=>setFiles(files===s.id?null:s.id)}>Teslimat belgeleri</button>
      {files===s.id && <PrivateFiles targetId={s.id} purpose="SHIPMENT"/>}
      {s.pickupProof && <p className="mt-1">Alım kanıtı: {s.pickupProof}</p>}{s.deliveryProof && <p className="mt-1">Teslim kanıtı: {s.deliveryProof}</p>}
      {(me.isCompanyAdmin || me.specialty==='LOGISTICS') && <div className="mt-3 flex flex-wrap gap-2">{s.status === 'PLANNED' && <Button onClick={() => setOpen({ s, action: 'confirm' })}>{s.vehicleMode==='SHARED'?'Taşıyıcı seç':'Aracı doğrula'}</Button>}{s.status === 'CONFIRMED' && offer.sellerId === companyId && <Button onClick={() => setOpen({ s, action: 'pickup' })}>Yüklemeyi onayla</Button>}{s.status === 'CONFIRMED' && offer.sellerId !== companyId && <span className="self-center text-muted">Göndericinin yükleme onayı bekleniyor</span>}{s.status === 'PICKED_UP' && (offer.buyerId === companyId ? <Button onClick={() => setOpen({ s, action: 'deliver' })}>Teslim aldım</Button> : <span className="self-center text-muted">Alıcının teslim onayı bekleniyor</span>)}{['PLANNED', 'CONFIRMED'].includes(s.status) && <Button variant="danger" onClick={() => setOpen({ s, action: 'cancel' })}>İptal et</Button>}</div>}</li>); })}</ul>}
    {open && <Advance {...open} onClose={() => setOpen(null)} onDone={done} />}</>}</Async>;
}
function Advance({ s, action, onClose, onDone }: { s: Shipment; action: 'confirm' | 'pickup' | 'deliver' | 'cancel'; onClose: () => void; onDone: () => void }) {
  const quotes = useApi<Quotes>(action==='confirm' && s.vehicleMode==='SHARED' ? `/shipments/${s.id}/quotes` : null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (extra: object) => { setBusy(true); setError(''); try { await api(`/shipments/${s.id}/advance`, { body: { action, ...extra } }); onDone(); } catch (e) { setError(message(e)); setBusy(false); } };
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void run({ proof: String(new FormData(e.currentTarget).get('proof')) }); };
  return <Dialog title={{ confirm: 'Taşıyıcı seç', pickup: 'Yüklemeyi onayla', deliver: 'Teslimatı onayla', cancel: 'Sevkiyatı iptal et' }[action]} onClose={onClose}>{error && <div className="mb-3"><ErrorBox error={error} /></div>}
    {action==='confirm' && s.vehicleMode!=='SHARED' ? <>
      <p className="mb-3">{s.vehicleLabel} · {s.loadKg} / {s.capacityKg} kg. Ücret tahmini yok. Bu onay yalnız örnek sevkiyatı ilerletir.</p>
      <Button disabled={busy} onClick={()=>run({})}>Onayla</Button>
    </> : action === 'confirm' ? quotes.error ? <ErrorBox error={quotes.error.message} retry={quotes.reload} /> : !quotes.data ? <Loading /> : <><p className="mb-3 text-sm text-muted">{quotes.data.note}. Gerçek bir taşıyıcıya talep gönderilmez. Plan sonu {dateTime(s.windowEnd)}.</p><ul className="space-y-2">{quotes.data.items.map((q) => <li key={q.carrierId} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 text-sm"><div><p className="font-medium">{q.name}, {q.vehicle}</p><p className="text-muted">{num(q.capacityKg)} kg kapasite. {q.authorizedNote ?? 'Bölge yetkisi doğrulanmadı'}.</p></div><div className="text-right"><p className="font-semibold">{money(q.quoteMinor, q.currency)}</p><Button disabled={busy || !q.fits} onClick={() => run({ carrierId: q.carrierId })}>{q.fits ? 'Seç' : 'Kapasite yetersiz'}</Button></div></li>)}</ul></>
      : action === 'cancel' ? <><p className="mb-4 text-sm">Anlaşma da iptal edilir ve ayrılan miktar ilana geri döner.</p><Button variant="danger" disabled={busy} onClick={() => run({})}>İptali onayla</Button></>
      : <form onSubmit={submit} className="space-y-4"><Field label="Kanıt notu" hint="İrsaliye no, teslim alan kişi veya kantar fişi"><input name="proof" required maxLength={500} className={inputClass} /></Field><Button type="submit" disabled={busy}>Onayla</Button></form>}</Dialog>;
}
interface GroupData { capacityKg: number; items: { windowStart: string; windowEnd: string; totalKg: number; distanceM: number; separateDistanceM: number; stops: { type: 'pickup' | 'dropoff'; name: string; own: boolean }[] }[] }
function Groups({ zoneId }: { zoneId: string }) {
  const groups = useApi<GroupData>(`/shipments/groups?zoneId=${zoneId}`);
  return <Async state={groups}>{(g) => <Panel title="Ortak sefer önerileri · Milk Run">{g.items.length === 0 ? <Empty>Zaman aralığı ve kapasitesi uyuşan birden fazla sevkiyat yok.</Empty> : <ul className="space-y-4">{g.items.map((r, i) => <li key={i} className="rounded-lg border border-line p-4 text-sm"><p className="font-semibold">{dateTime(r.windowStart)} – {dateTime(r.windowEnd)}</p><p className="text-muted">Toplam {num(r.totalKg)} kg, duraklar arası {distance(r.distanceM)} (ayrı seferlerde yüklü mesafe {distance(r.separateDistanceM)})</p><ol className="mt-3 list-decimal space-y-1 pl-5">{r.stops.map((s, k) => <li key={k} className={s.own ? 'font-medium' : ''}>{s.type === 'pickup' ? 'Alım' : 'Teslim'}: {s.name}</li>)}</ol></li>)}</ul>}<p className="mt-3 text-xs text-muted">Araç kapasitesi {num(g.capacityKg)} kg. Durak sırası kuş uçuşu mesafeyle tahmin edilir. Yol güzergâhı doğrulanmadı.</p></Panel>}</Async>;
}
