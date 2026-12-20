'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Monthly } from '@/components/monthly';
import { EnergyChart } from '@/components/energy-chart';
import { useSession } from '@/components/session';
import { Async, Badge, Button, Empty, ErrorBox, Field, inputClass, OriginBadge, PageHeader, Panel, Tabs } from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { date, dateTime, money, num, toMinor } from '@/lib/format';
import type { Energy, Origin } from '@/lib/types';

export default function Analytics() {
  const { me, zone } = useSession();
  type Tab='enerji'|'etki'|'aktar'|'aylik';
  const [tab,setTab]=useState<Tab>('enerji');
  const canReport=!!me.companyId && (me.isCompanyAdmin || me.specialty==='ENERGY');
  const items:[Tab,string][]=[['enerji','Enerji']];
  if(me.companyId)items.push(['etki','Karbon ve kaynak etkisi']);
  if(canReport)items.push(['aylik','Aylık göstergeler'],['aktar','Sayaç verisi aktar']);
  return <><PageHeader title="Analitik" /><Tabs value={tab} onChange={setTab} items={items}/>
    {tab==='enerji'?<EnergyView zoneId={zone.id}/>:tab==='etki'?<Impact/>:tab==='aylik'&&canReport?
      <Monthly key={me.companyId} admin={me.isCompanyAdmin} demo={me.company?.origin==='DEMO'}/>:<Import canImport={canReport}/>}</>;
}
const pct = (v: number | null) => (v === null ? 'Karşılaştırılamıyor' : `${v > 0 ? '+' : v < 0 ? '-' : ''}%${num(Math.abs(v), 1)}`);
function EnergyView({ zoneId }: { zoneId: string }) {
  const [days, setDays] = useState(7);
  const energy = useApi<Energy>(`/energy/summary?zoneId=${zoneId}&days=${days}`);
  return <><label className="mb-4 flex items-center gap-2 text-sm">Dönem<select value={days} onChange={(e) => setDays(Number(e.target.value))} className="min-h-10 rounded-lg border border-line bg-white px-3">{[1, 7, 14].map((d) => <option key={d} value={d}>Son {d} gün</option>)}</select></label>
    <Async state={energy}>{(e) => <div className="space-y-4">{e.totalKwh === null ? <Panel><Empty>Bu bölge için görebileceğiniz enerji ölçümü yok.</Empty></Panel> : <>
      <div className="grid items-start gap-4 lg:grid-cols-2"><Panel title={`${num(e.totalKwh / 1000, 2)} MWh`} action={<span className="flex gap-1">{e.origins.map((o) => <OriginBadge key={o} origin={o} />)}</span>}><p className="mb-3 text-sm text-muted">{date(e.from)} – {date(new Date(Date.parse(e.to!) - 1).toISOString())}. {e.companyCount} firmanın {e.measuredCount} tanesinde ölçüm var.</p><EnergyChart daily={e.daily} /></Panel>
        <Panel title="Dikkat gerektirenler">{e.anomalies.length ? <ul className="divide-y divide-line text-sm">{e.anomalies.map((a) => <li key={a.companyId + a.type} className="py-3"><b>{a.name}</b><p className="text-muted">{a.detail}</p></li>)}</ul> : <Empty>Eşikleri aşan bir durum yok.</Empty>}<p className="text-xs text-muted">Basit eşik kontrolüdür: mesai dışı artış en az %20 veya ortalamadan 4 standart sapma yüksek tepe yük.</p></Panel></div>
      <Panel title="Tesis bazında"><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="text-muted"><tr className="border-b border-line [&>th]:py-2 [&>th]:pr-4 [&>th]:font-medium"><th>Firma</th><th>Tüketim</th><th>Tepe yük</th><th>Mesai dışı payı</th><th>Önceki döneme göre</th><th>Ölçüm kapsamı</th></tr></thead><tbody className="divide-y divide-line tabular-nums">{e.perCompany.map((c) => <tr key={c.companyId} className="[&>td]:py-2.5 [&>td]:pr-4"><td><Link className="font-medium text-primary hover:underline" href={`/app/firmalar/${c.companyId}`}>{c.name}</Link></td><td>{num(c.kwh / 1000, 2)} MWh</td><td>{num(c.peakKw, 0)} kW<span className="block text-xs text-muted">{dateTime(c.peakAt)}</span></td><td>{c.offHoursShare === null ? '–' : `%${num(c.offHoursShare * 100, 0)}`}</td><td>{pct(c.changePct)}</td><td>%{num(c.coverage * 100, 0)}</td></tr>)}</tbody></table></div></Panel></>}
      {e.aggregate && <Panel title="Firmaların özel ölçümleri"><p className="text-sm text-muted">{e.aggregate.suppressed ? `Gizlilik için en az ${e.aggregate.minimum} firma veri paylaşmadan toplam gösterilmez.` : `${e.aggregate.companies} firmanın toplamı ${num(e.aggregate.kwh! / 1000, 2)} MWh.`}</p></Panel>}</div>}</Async></>;
}
interface ImpactData { deliveredKg: number; avoidedKgCo2e: number | null; withoutFactor: number; items: { economic?: {valueMinor:number; currency:string}|null; agreementId: string; massKg: string; avoidedKgCo2e: string | null; factorSource: string | null; factorVersion: string | null; formula: string; agreement: { offer: { id: string; listing: { title: string; origin: Origin } } } }[] }
function Scenario({valueMinor,currency}:{valueMinor:number;currency:string}){
  const [baseline,setBaseline]=useState('');
  const [extra,setExtra]=useState('');
  const reference=toMinor(baseline),costs=toMinor(extra);
  return <details className="mt-2">
    <summary className="cursor-pointer font-medium text-primary">Alıcı maliyet senaryosu · {money(valueMinor,currency)} anlaşma tutarı</summary>
    <p className="my-2 text-muted">Aynı miktar için alternatif toplam maliyetten anlaşma tutarı ile ek giderler çıkarılır. Sonuç yalnızca bu ekrandaki varsayımlara dayanır. Tahsilat yapılmaz.</p>
    <div className="grid gap-2 sm:grid-cols-2">
      <Field label={'Alternatif toplam ('+currency+')'}><input className={inputClass} inputMode="decimal" value={baseline} onChange={e=>setBaseline(e.target.value)}/></Field>
      <Field label={'Taşıma ve işleme ('+currency+')'}><input className={inputClass} inputMode="decimal" value={extra} onChange={e=>setExtra(e.target.value)}/></Field>
    </div>
    <p role="status" className="mt-2 font-semibold">{reference===null||costs===null?'İki tutarı da girin.':'Tahmini fark '+money(reference-valueMinor-costs,currency)}</p>
  </details>;
}
function Impact() {
  const impact = useApi<ImpactData>('/impact');
  return <Async state={impact}>{(d) => d.items.length === 0 ? <Panel><Empty>Teslim edilmiş işlem yok. Etki yalnız teslimatı onaylanan gerçek miktardan hesaplanır.</Empty></Panel> : <div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2"><Panel title="Yeniden kullanılan kütle"><p className="text-2xl font-bold">{num(d.deliveredKg)} kg</p></Panel><Panel title="Tahmini önlenen emisyon" action={<Badge tone="amber">Tahmin</Badge>}><p className="text-2xl font-bold">{d.avoidedKgCo2e === null ? 'Hesaplanamıyor' : `${num(d.avoidedKgCo2e, 1)} kg CO₂e`}</p>{d.withoutFactor > 0 && <p className="text-sm text-muted">{d.withoutFactor} işlem için katsayı yok.</p>}</Panel></div>
    <Panel title="Hesap dökümü"><ul className="divide-y divide-line text-sm">{d.items.map((i) => <li key={i.agreementId} className="py-3"><div className="flex flex-wrap justify-between gap-2"><Link href={`/app/operasyonlar/teklif/${i.agreement.offer.id}`} className="font-medium hover:text-primary">{i.agreement.offer.listing.title}</Link><OriginBadge origin={i.agreement.offer.listing.origin}/><span>{num(i.massKg)} kg, {i.avoidedKgCo2e === null ? 'katsayı yok' : `${num(i.avoidedKgCo2e, 1)} kg CO₂e`}</span></div><p className="text-muted">{i.formula}{i.factorSource && `. ${i.factorSource} (${i.factorVersion})`}</p>{i.economic&&<Scenario {...i.economic}/>}</li>)}</ul></Panel></div>}</Async>;
}
interface Report { valid: number; duplicates: number; new: number; errorCount: number; errors: string[]; totalKwh: number; written: number }
function Import({ canImport }: { canImport: boolean }) {
  const [csv, setCsv] = useState('');
  const [minutes, setMinutes] = useState(60);
  const [source, setSource] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (run: () => void) => { run(); setReport(null); };
  const run = async (dryRun: boolean) => { setBusy(true); setError(''); try { setReport(await api<Report>('/energy/import', { body: { csv, minutes, source, dryRun } })); } catch (e) { setError(message(e)); } finally { setBusy(false); } };
  if (!canImport) return <Panel><Empty>Sayaç verisini yalnız firma yöneticisi aktarabilir.</Empty></Panel>;
  return <Panel className="max-w-2xl"><div className="space-y-4"><p className="text-sm text-muted">Verileriniz yalnız firmanıza görünür ve yapay zekâ servislerine gönderilmez.</p>{error && <ErrorBox error={error} />}
    <Field label="CSV dosyası" hint="Başlık satırı: zaman,kwh. Örnek: 2026-12-01T08:00+03:00,12.5"><input type="file" accept=".csv,text/csv" className={`${inputClass} py-2`} onChange={async (e) => { const t = await e.target.files?.[0]?.text(); if (t !== undefined) change(() => setCsv(t)); }} /></Field>
    <Field label="Veya veriyi girin"><textarea rows={6} value={csv} onChange={(e) => change(() => setCsv(e.target.value))} placeholder={'zaman,kwh\n2026-12-01T08:00+03:00,12.5'} className={`${inputClass} py-2 font-mono`} /></Field>
    <div className="grid gap-3 sm:grid-cols-2"><Field label="Ölçüm aralığı"><select value={minutes} onChange={(e) => change(() => setMinutes(Number(e.target.value)))} className={inputClass}>{[15, 30, 60].map((m) => <option key={m} value={m}>{m} dakika</option>)}</select></Field><Field label="Veri kaynağı"><input value={source} onChange={(e) => change(() => setSource(e.target.value))} placeholder="Ana sayaç" maxLength={200} className={inputClass} /></Field></div>
    {report && <div role="status" className="rounded-lg bg-canvas p-4 text-sm"><p className="font-semibold">{report.written > 0 ? `${report.written} ölçüm kaydedildi.` : `${report.new} yeni ölçüm, ${num(report.totalKwh)} kWh.`}</p><p>{report.duplicates} kayıt zaten var, {report.errorCount} satır hatalı.</p>{report.errors.length > 0 && <ul className="mt-2 list-disc pl-5 text-red-800">{report.errors.map((x) => <li key={x}>{x}</li>)}</ul>}</div>}
    <div className="flex gap-2"><Button variant="secondary" disabled={busy || !csv.trim() || !source.trim()} onClick={() => run(true)}>Kontrol et</Button><Button disabled={busy || !report || report.errorCount > 0 || report.new === 0 || report.written > 0} onClick={() => run(false)}>Kaydet</Button></div></div></Panel>;
}
