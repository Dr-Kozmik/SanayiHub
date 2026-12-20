'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CandidateCard, Comparison, RelationItem } from '@/components/candidates';
import { CommandBar } from '@/components/command-bar';
import { EnergyChart } from '@/components/energy-chart';
import { Icon } from '@/components/icons';
import { CompanyList } from '@/components/company-list';
import { IndustrialMap, LOCATION_LABEL, type MapView, type Mode, type Role } from '@/components/industrial-map';
import { useSession } from '@/components/session';
import { Async, Button, ButtonLink, Dialog, Empty, ErrorBox, MatchBadge, OriginBadge } from '@/components/ui';
import { History, Results, Source } from '@/components/assistant';
import { isId, readResult, type Thread } from '@/lib/assistant';
import { ApiError, api, message, useApi } from '@/lib/api';
import { num } from '@/lib/format';
import type { AssistantResult, MapData, Match, Page, Origin, Relation } from '@/lib/types';

/** Aday ilişkilerden en öncelikli beşi: verici koyu mavi, alıcı açık mavi. */
function relationView(relations: Relation[], legend = true): MapView {
  const pairs = [...new Map(relations.map((r) => [`${r.giver.id}>${r.receiver.id}`, r])).values()].slice(0, 5); const roles: Record<string, Role> = {};
  for (const r of pairs) roles[r.receiver.id] = 'eligible';
  for (const r of pairs) roles[r.giver.id] = 'source';
  return { roles, links: pairs.map((r) => ({ id: r.id, from: r.giver.id, to: r.receiver.id, review: false })), focus: Object.keys(roles), legend: legend && pairs.length ? [['source', 'Olası verici'], ['eligible', 'Olası alıcı']] : [] };
}
function buildView(data: MapData, result: AssistantResult | null, mode: Mode, selected: string | null, relations: Relation[]): MapView {
  const links = data.connections.features.map(({ properties: p }) => ({ id: p.matchId, from: p.sourceId, to: p.targetId, review: p.status !== 'ELIGIBLE' }));
  if (result?.intent === 'symbiosis') return mode === 'demo' ? { roles:{},links:[],focus:[],legend:[] } : relationView(result.research ?? []);
  if (result?.intent === 'resource_match') {
    if (mode !== 'demo') return relationView(result.research ?? []);
    const roles: Record<string, Role> = {};
    const out: MapView['links'] = [];
    for (const c of [...(result.candidates ?? [])].reverse()) {
      roles[c.companyId] = c.status === 'ELIGIBLE' ? 'eligible' : c.status === 'NEEDS_REVIEW' ? 'review' : 'rejected';
      if (c.status !== 'REJECTED' && result.sourceCompanyId) {
        const [from, to] = result.direction === 'find_buyers' ? [result.sourceCompanyId, c.companyId] : [c.companyId, result.sourceCompanyId];
        out.push({ id: c.listingId, from, to, review: c.status === 'NEEDS_REVIEW' });
      }
    }
    if (result.sourceCompanyId) roles[result.sourceCompanyId] = 'source';
    const who = result.direction === 'find_buyers' ? 'alıcı' : 'tedarikçi';
    return { roles, links: out.slice(-5), focus: [...(result.sourceCompanyId ? [result.sourceCompanyId] : []), ...result.authorizedEntityIds], legend: [['source', 'Firmam'], ['eligible', `Uygun ${who}`], ['review', 'İnceleme gerekli'], ['rejected', 'Elendi']] };
  }
  if (result?.intent === 'energy_analysis') {
    const list = result.energy?.perCompany ?? [];
    const max = Math.max(1, ...list.map((c) => c.kwh));
    const roles: Record<string, Role> = mode === 'demo' ? Object.fromEntries(data.companies.filter((c) => c.origin === 'DEMO').map((c) => [c.id, 'nodata'])) : {};
    for (const c of list) roles[c.companyId] = c.kwh > max * 0.66 ? 'high' : c.kwh > max * 0.33 ? 'mid' : 'low';
    return { roles, links: [], focus: [], legend: [['low', 'Düşük'], ['mid', 'Orta'], ['high', 'Yüksek'], ['nodata', 'Veri yok']] };
  }
  if (result?.intent === 'ecosystem_query') {
    const { sector } = result;
    const ids = sector ? data.companies.filter((c) => c.sector?.includes(sector)).map((c) => c.id) : result.authorizedEntityIds;
    return { roles: Object.fromEntries(ids.map((id) => [id, 'eligible'])), links: [], focus: sector ? ids : [], legend: [['eligible', 'Sonuçtaki firmalar']] };
  }
  if (result?.authorizedEntityIds.length) {
    const allowed = new Set(result.authorizedEntityIds);
    const ids = data.companies.filter(c=>allowed.has(c.id) && (c.origin==='DEMO')===(mode==='demo')).map(c=>c.id);
    return {roles:Object.fromEntries(ids.map(id=>[id,'eligible'])),links:[],focus:ids.slice(0,10),legend:ids.length?[['eligible','SİM sonuçları']]:[]};
  }
  if (selected && mode !== 'demo') { const v = relationView(relations); return { ...v, roles: v.links.length ? v.roles : {}, focus: [] }; }
  return { roles: {}, links: mode === 'demo' ? links : [], focus: [], legend: [] };
}

export default function Home() {
  return <Suspense><HomeContent /></Suspense>;
}
function HomeContent() {
  const { zone, me } = useSession();
  const sim = useSearchParams().get('panel') === 'sim';
  useEffect(() => { if (sim) document.getElementById('sim-command-input')?.focus(); }, [sim]);
  // Bölge değişince sorgu ve seçim sıfırlanır.
  return <Workspace key={[zone.id,me.userId,me.companyId].join('/')} zoneId={zone.id} companyId={me.companyId} />;
}

function Workspace({ zoneId, companyId }: { zoneId: string; companyId: string | null }) {
  const map = useApi<MapData>(`/zones/${zoneId}/map`);
  const [result, setResult] = useState<AssistantResult | null>(null);
  const [thread,setThread] = useState<Thread>();
  const [historyOpen,setHistoryOpen] = useState(false);
  const [conflict,setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('schematic');
  const [tab, setTab] = useState<'you' | 'firms'>('you');
  const [showLinks, setShowLinks] = useState(true);
  const [comparing, setComparing] = useState(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(()=>()=>abort.current?.abort(),[]);
  function restart(next?:Thread){
    abort.current?.abort(); abort.current=null;
    setThread(next); setBusy(false); setError(''); setConflict(false); setHistoryOpen(false);
    setResult(null); setSelected(null); setComparing(false); setMode('schematic');
  }
  const ask = async (text: string, allowExternalAI=false) => {
    if (busy || conflict) return;
    abort.current?.abort();
    const current = (abort.current = new AbortController());
    setBusy(true); setError('');
    try {
      const response = await api<AssistantResult>('/assistant/query', {
        body: { zoneId, text, allowExternalAI, conversationId: thread?.id, expectedRevision: thread?.revision }, signal: current.signal });
      if(current.signal.aborted || abort.current!==current) return;
      const r=readResult(response,zoneId,thread);
      setThread({id:r.conversationId,revision:r.revision});
      setShowLinks(true); setComparing(false);
      setResult(r); setSelected(null);
      // İlan ve ölçümler yalnız örnek firmalardaysa örnek senaryo, değilse bütün firmaların göründüğü temsili yerleşim açılır.
      const main = r.candidates?.length ? r.candidates.map((c) => c.companyId) : (r.energy?.perCompany.map((c) => c.companyId) ?? []);
      const origins = new Map(map.data?.companies.map((c) => [c.id, c.origin]));
      const targets=main.length?main:r.authorizedEntityIds;
      setMode(m=>targets.length && targets.every(id=>origins.get(id)==='DEMO') && !(m==='schematic' && r.research?.length) ? 'demo' : m==='demo'?'schematic':m);
    } catch (e) {
      if(current.signal.aborted || abort.current!==current) return;
      if(e instanceof ApiError && e.status===409) {setConflict(true);setError('Konuşma değişti. Son mesajları kontrol edip yeniden gönderin.');}
      else setError(message(e));
    } finally { if (abort.current === current) setBusy(false); }
  };
  const energy = result?.intent === 'energy_analysis' ? result.energy : undefined;
  const picked = map.data?.companies.find((c) => c.id === selected);
  const profile = useApi<{ relations: Relation[] }>(picked && picked.origin !== 'DEMO' ? `/companies/${picked.id}` : null);
  const relations = useMemo(() => (picked && profile.data ? profile.data.relations : []), [picked, profile.data]);
  const view = useMemo(() => (map.data ? buildView(map.data, result, mode, selected, relations) : null), [map.data, result, mode, selected, relations]);
  const firms = useMemo(() => map.data?.companies.filter((c) => c.origin !== 'DEMO') ?? [], [map.data]);
  const hasDemo = !!map.data && firms.length < map.data.companies.length;
  const mapped = firms.filter((c) => c.location === 'mapped_footprint').length;
  const choose = (id: string | null) => { setSelected(id); const c=map.data?.companies.find(x=>x.id===id); if(!c)return;
    if(c.origin==='DEMO') setMode('demo'); else if(mode==='demo') setMode('schematic'); };
  // Gerçek firmaların haritasında örnek ilanlar değil, araştırma ilişkileri anlatılır.
  const studied = mode !== 'demo' && result?.intent === 'resource_match' && !!result.research?.length;
  // Sonuçtaki araştırma firmalarının çoğunun gerçek konumu yok; temsili görünüm kullanıcıya önerilir.
  const offer = mode !== 'schematic' && (picked ? picked.origin !== 'DEMO' && picked.location !== 'mapped_footprint' : !!result?.research?.length || (result?.intent === 'ecosystem_query' && firms.length > 0));
  const pickedEnergy = energy?.perCompany.find((c) => c.companyId === selected);
  const open = result?.candidates?.filter((c) => c.status !== 'REJECTED') ?? [];

  return (
    <div className="relative flex flex-col gap-3 pt-3 xl:block xl:h-dvh xl:pt-0">
      <div className="z-10 flex flex-col gap-2 px-4 xl:absolute xl:left-4 xl:right-[380px] xl:top-4 xl:px-0">
        <CommandBar key={thread?.id ?? 'new'} active={!!thread} onNew={()=>restart()} onHistory={()=>setHistoryOpen(true)} busy={busy} onSubmit={ask} onAbort={() => abort.current?.abort()} />
        <div data-map-overlay className="flex max-w-full flex-wrap gap-1 pb-1 sm:gap-2">
          {([['500 kg alüminyum için uygun alıcıları göster', 'layers', 'Kaynak bul', '#0f766e'], ['Son 7 gün enerji tüketimini analiz et', 'bolt', 'Enerjiyi analiz et', '#0f766e'], ['Bölgedeki potansiyel simbiyoz ilişkilerini haritada göster', 'network', 'Simbiyoz ağı', '#0f766e']] as const).map(([q, icon, label, color]) => (
            <button key={label} disabled={busy||conflict} type="button" onClick={() => ask(q)} className="shrink-0 flex min-h-10 items-center gap-2 rounded-full bg-white px-2 py-1 text-xs font-semibold shadow-md hover:bg-canvas sm:pl-1.5 sm:pr-4 sm:text-sm"><span className="hidden size-7 place-items-center rounded-full text-white sm:grid" style={{ background: color }}><Icon name={icon} size={16} /></span>{label}</button>))}
        </div>
        {error && <ErrorBox error={error} />}{conflict && <Button onClick={()=>setHistoryOpen(true)}>Güncel konuşmayı yükle</Button>}
      </div>
      <div className="h-[62dvh] min-h-96 xl:absolute xl:inset-0 xl:h-auto">
        <Async state={map}>{(data) => data.zone.demoScene !== 'aosb' || !view ? <NoGeometry data={data} result={result} /> : (
          <IndustrialMap data={data} mode={mode} view={view} selected={selected} own={companyId} onSelect={choose} showLinks={showLinks}>
            <div data-map-overlay className="absolute left-3 top-3 w-64 rounded-2xl bg-white p-3.5 shadow-md xl:left-4 xl:top-44 xl:w-72">
              <div role="group" aria-label="Harita modu" className="mb-3 flex rounded-xl bg-canvas p-1 text-xs font-bold">{([['geo', 'Gerçek'], ['schematic', 'Ağ'], ...(hasDemo ? [['demo', 'Örnek']] : [])] as [Mode, string][]).map(([m, label]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); if (picked && (picked.origin === 'DEMO') !== (m === 'demo')) setSelected(null); }} className={`min-h-8 flex-1 rounded-lg ${mode === m ? 'bg-white text-primary shadow-sm' : 'text-muted hover:text-ink'}`}>{label}</button>)}</div>
              {picked ? <>
                <div className="flex items-start justify-between gap-2"><p className="font-bold leading-snug">{picked.name}</p><button type="button" aria-label="Seçimi kapat" onClick={() => setSelected(null)} className="-mr-1 grid size-7 shrink-0 place-items-center rounded hover:bg-canvas"><Icon name="close" size={16} /></button></div>
                <p className="mb-1.5 text-sm text-muted">{picked.sector ?? 'Sektör bilinmiyor'}</p>
                <p className="text-sm">{mode === 'schematic' && picked.location !== 'mapped_footprint' ? 'Bina konumu doğrulanmadı' : LOCATION_LABEL[picked.location]}</p>
                {picked.addresses.map((x) => <p key={x.address} className="mt-1 text-sm text-muted">{x.address} <Source value={x.source} label="Kaynak"/></p>)}
                {energy && <p className="mt-1 text-sm">{pickedEnergy ? `${num(pickedEnergy.kwh / 1000, 1)} MWh, tepe ${num(pickedEnergy.peakKw, 0)} kW` : 'Enerji ölçümü yok'}</p>}
                {!result && mode === 'schematic' && view.links.length > 0 && <p className="mt-1 text-sm">{view.links.length} olası bağlantı gösteriliyor</p>}
                <Link href={`/app/firmalar/${picked.id}`} className="mt-1 flex min-h-9 items-center text-sm font-bold text-primary">Profili aç</Link>
              </> : <>
                <p className="font-bold">{result ? { symbiosis:'Simbiyoz ağı', resource_match: 'Kaynak eşleşmeleri', energy_analysis: 'Enerji görünümü', ecosystem_query: 'Firma sonuçları' }[result.intent as string] ?? data.zone.name : data.zone.name}</p>
                <p className="mt-0.5 text-sm text-muted">{mode === 'demo' ? `${data.companies.length - firms.length} örnek firma` : mode === 'geo' ? `${mapped} firmanın binası biliniyor, ${firms.length - mapped} firmanın konumu doğrulanmadı` : `${firms.length} firma · Şematik konumlar`}</p>
                {!energy && view.links.length > 0 && <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={showLinks} onChange={(e) => setShowLinks(e.target.checked)} className="size-4 accent-primary" />Bağlantılar</label>}
                {result && <button type="button" onClick={() => { setResult(null); setSelected(null); }} className="flex min-h-9 items-center gap-1 text-sm font-bold text-primary"><Icon name="back" size={16} />Genel görünüme dön</button>}
              </>}
              {offer && <button type="button" onClick={() => setMode('schematic')} className="mt-1 min-h-10 w-full rounded-lg bg-primary px-3 text-sm font-bold text-white">Ağ görünümünde aç</button>}
            </div>
          </IndustrialMap>
        )}</Async>
      </div>
      <aside data-map-overlay aria-live="polite" aria-busy={busy} className="z-10 mx-4 overflow-auto rounded-2xl bg-white p-5 shadow-lg xl:absolute xl:right-4 xl:top-4 xl:max-h-[calc(100%-2rem)] xl:mx-0 xl:w-[348px]">
          {!result ? <>
            {firms.length > 0 && <div role="group" aria-label="Panel" className="mb-4 flex rounded-xl bg-canvas p-1 text-sm font-bold">{([['you', 'Senin için'], ['firms', `Firmalar (${firms.length})`]] as const).map(([t, label]) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`min-h-9 flex-1 rounded-lg ${tab === t ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{label}</button>)}</div>}
            {tab === 'firms' && firms.length > 0 ? <CompanyList companies={firms} selected={selected} onSelect={choose} /> : <ForYou companyId={companyId} />}
          </> : <>
            <h2 className="text-xl font-bold">{studied ? `${result.material?.name.replace(' (demo)', '') ?? 'Malzeme'}: olası bağlantılar` : result.title}</h2>
            <p className="mt-2 text-sm text-muted">{studied ? 'Ekip araştırmasından gelen, doğrulanmamış aday ilişkiler. Haritada öncelikli beşi gösteriliyor.' : result.summary}</p>
            <Results result={result} select={choose}/>{result.intent==='symbiosis' && <ButtonLink href="/app/simbiyoz">Tüm adayları incele</ButtonLink>}
            {energy && energy.totalKwh===null && <Empty>Bu dönemde ölçüm yok.</Empty>}
            {energy && energy.totalKwh!==null ? <div className="mb-4">
              <div className="flex items-end justify-between gap-2"><p className="text-4xl font-extrabold tracking-tight">{num(energy.totalKwh / 1000, 1)} <span className="text-lg">MWh</span></p>{energy.origins.map((o) => <OriginBadge key={o} origin={o} />)}</div>
              <p className="mb-3 text-sm text-muted">Toplam elektrik, {energy.days} gün</p>
              <EnergyChart daily={energy.daily} />
              <p className="mt-2 text-xs text-muted">{energy.companyCount} firmanın {energy.measuredCount} tanesinde ölçüm var.</p>
              {energy.anomalies.length > 0 && <div className="mt-4 rounded-xl bg-amber-100 p-3 text-sm text-amber-950"><p className="font-bold">Dikkat gerektirenler</p><ul className="mt-1 space-y-1.5">{energy.anomalies.map((a) => <li key={a.companyId + a.type}><button type="button" className="text-left hover:underline" onClick={() => choose(a.companyId)}><b>{a.name}:</b> {a.detail}</button></li>)}</ul></div>}
            </div> : null}
            {!studied && !!result.missingFields?.length && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Eksik bilgi: {result.missingFields.join(', ')}. Bu bilgiler tamamlanmadan eşleşme kesinleşmez.</p>}
            {studied && !!result.candidates?.length && <div className="mb-3 [&>*]:w-full"><Button variant="secondary" onClick={() => setMode('demo')}>Örnek ilan sonuçlarını göster</Button></div>}
            {!studied && !!result.candidates?.length && <ul className="space-y-3">{result.candidates.map((c) => <CandidateCard key={c.listingId} c={c} active={c.companyId === selected} onSelect={() => choose(c.companyId)} />)}</ul>}
            {!!result.research?.length && <>{!studied && <h3 className="mb-2 mt-4 font-semibold">Araştırma adayları</h3>}<ul className="space-y-2">{result.research.map((r) => <RelationItem key={r.id} r={r} select={choose} />)}</ul></>}
            <div className="mt-4 space-y-2 [&>*]:w-full">
              {!studied && open.length > 1 && <Button onClick={() => setComparing(true)}>Adayları karşılaştır</Button>}
              {result.draft && <ButtonLink variant="secondary" href={`/app/pazar/yeni?${new URLSearchParams({ tur: result.draft.kind, malzeme: result.draft.materialId, malzemeAdi: result.draft.materialName, miktar: result.draft.quantity, birim: result.draft.unit, baslik: result.draft.title })}`}>İlan taslağı oluştur</ButtonLink>}
              {isId(result.sourceListingId) && <ButtonLink variant="secondary" href={`/app/pazar/${result.sourceListingId}`}>Kaynak ilanımı aç</ButtonLink>}
              {result.intent === 'energy_analysis' && <ButtonLink variant="secondary" href="/app/analitik">Ayrıntılı analiz</ButtonLink>}
              {result.operations && <ButtonLink href="/app/operasyonlar">Operasyonlara git</ButtonLink>}
            </div>
            {result.companies && <><ul className="divide-y divide-line">{result.companies.slice(0, 12).map((c) => <li key={c.id}><Link href={`/app/firmalar/${c.id}`} className="block py-2.5 text-sm hover:text-primary"><span className="font-medium">{c.name}</span><span className="block text-muted">{c.sector}</span></Link></li>)}</ul>{(result.total ?? 0) > 12 && <Link href={`/app/firmalar${result.sector ? `?sektor=${encodeURIComponent(result.sector)}` : ''}`} className="mt-2 inline-block text-sm font-semibold text-primary">Tümünü göster ({result.total})</Link>}</>}
            {(result.intent === 'unsupported' || result.intent === 'chat') && <ul className="space-y-2">{result.suggestions.map((s) => <li key={s}><Button variant="secondary" className="w-full !justify-start text-left" onClick={() => ask(s)}>{s}</Button></li>)}</ul>}
          </>}
      </aside>
      {historyOpen && <History active={thread?.id} zoneId={zoneId} close={()=>setHistoryOpen(false)} resume={restart}/>}
      {comparing && <Dialog wide title="Aday karşılaştırması" onClose={() => setComparing(false)}><Comparison items={open.slice(0, 4)} /></Dialog>}
    </div>
  );
}

function ForYou({ companyId }: { companyId: string | null }) {
  const matches = useApi<Match[]>(companyId ? '/matches' : null);
  return <><h2 className="mb-3 text-xl font-bold">Senin için</h2>
    {!companyId ? <><p className="mb-4 text-sm text-muted">Bölge yöneticisi hesabında firmaya özel fırsat gösterilmez.</p><ButtonLink href="/app/yonetim">Bölge yönetimini aç</ButtonLink></> : (
      <Async state={matches}>{(all) => { const list = all.filter((m) => m.status !== 'REJECTED').slice(0, 3); return list.length ? <>
        <ul className="space-y-3">{list.map((m) => { const other = m.supply.companyId === companyId ? m.need : m.supply; return (
          <li key={m.id}><Link href={`/app/pazar/${other.id}`} className="block rounded-xl border border-line p-3 hover:border-primary"><span className="font-semibold">{other.title}</span><span className="mb-2 block text-sm text-muted">{other.company.name}, {num(other.quantity)} {other.unit}</span><span className="flex gap-1.5"><MatchBadge status={m.status} /><OriginBadge origin={other.origin} /></span></Link></li>); })}</ul>
        <Link href="/app/pazar?sekme=eslesme" className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-primary">Tüm eşleşmeler</Link></>
        : <><Empty>Henüz eşleşme yok. Elinizdeki kaynağı veya ihtiyacınızı ekleyin.</Empty><ButtonLink href="/app/pazar/yeni">İlan ekle</ButtonLink></>; }}</Async>)}</>;
}

/** Doğrulanmış koordinat yoksa sahte işaret koymak yerine kayıtlar listelenir. */
function NoGeometry({ data, result }: { data: MapData; result: AssistantResult | null }) {
  const firms = useApi<Page<{ id: string; name: string; sector: string | null; origin: Origin; relationCount: number }>>(`/companies?zoneId=${data.zone.id}&pageSize=40`);
  const highlighted = new Set([...(result?.authorizedEntityIds ?? []), ...(result?.research ?? []).flatMap((r) => [r.giver.id, r.receiver.id])]);
  return (
    <section className="h-full overflow-auto bg-white p-5 xl:pb-6 xl:pr-[390px] xl:pt-48">
      <h2 className="text-lg font-semibold">{data.zone.name}</h2>
      <p className="mb-3 mt-1 max-w-prose text-sm text-muted">Bu bölgedeki {data.missingLocation} firmanın tesis koordinatı henüz doğrulanmadı. Tahmini konum göstermemek için firmalar liste olarak sunuluyor.</p>
      <Async state={firms}>{(p) => <><ul className="grid gap-x-6 sm:grid-cols-2">{p.items.map((c) => <li key={c.id} className="border-b border-line"><Link href={`/app/firmalar/${c.id}`} className={`block py-2.5 text-sm hover:text-primary ${highlighted.has(c.id) ? 'font-bold text-primary' : ''}`}>{c.name}<span className="block font-normal text-muted">{c.sector ?? 'Sektör bilinmiyor'}{c.relationCount > 0 && `, ${c.relationCount} aday ilişki`}</span></Link></li>)}</ul><div className="mt-4"><ButtonLink variant="secondary" href="/app/firmalar">Tüm firmalar ({p.total})</ButtonLink></div></>}</Async>
    </section>
  );
}
