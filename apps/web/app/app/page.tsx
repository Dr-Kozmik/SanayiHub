'use client';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CandidateCard, Comparison, RelationItem } from '@/components/candidates';
import { CommandBar } from '@/components/command-bar';
import { EnergyDashboard } from '@/components/energy-dashboard';
import { SelectedCompany, SimVisuals } from '@/components/sim-visuals';
import { Icon } from '@/components/icons';
import { CompanyList } from '@/components/company-list';
import { IndustrialMap, LOCATION_LABEL, type MapView, type Mode, type Role } from '@/components/industrial-map';
import { useSession } from '@/components/session';
import { Async, Button, ButtonLink, Dialog, Empty, ErrorBox, MatchBadge, OriginBadge } from '@/components/ui';
import { History, Results, Source } from '@/components/assistant';
import { isId, readResult, type Thread } from '@/lib/assistant';
import { ApiError, api, message, useApi } from '@/lib/api';
import { num } from '@/lib/format';
import type { AssistantResult, Company, MapData, Match, Page, Origin, Relation } from '@/lib/types';

/** Aday ilişkilerden en öncelikli beşi: verici koyu yeşil, alıcı açık yeşil. */
function relationView(relations: Relation[], legend = true): MapView {
  const pairs = [...new Map(relations.map((r) => [`${r.giver.id}>${r.receiver.id}`, r])).values()].slice(0, 5); const roles: Record<string, Role> = {};
  for (const r of pairs) roles[r.receiver.id] = 'eligible';
  for (const r of pairs) roles[r.giver.id] = 'source';
  return { roles, links: pairs.map((r) => ({ id: r.id, from: r.giver.id, to: r.receiver.id, review: true })), focus: Object.keys(roles), legend: legend && pairs.length ? [['source', 'Olası verici'], ['eligible', 'Olası alıcı']] : [] };
}
function buildView(data: MapData, result: AssistantResult | null, mode: Mode, selected: string | null, relations: Relation[]): MapView {
  const links = data.connections.features.map(({ properties: p }) => ({ id: p.matchId, from: p.sourceId, to: p.targetId, review: p.status !== 'ELIGIBLE' }));
  if (result?.intent === 'symbiosis') return mode === 'demo' ? { roles:{},links:[],focus:[],legend:[] } : relationView(result.research ?? []);
  if (result?.intent === 'resource_match') {
    if (mode !== 'demo' && result.research?.length) return relationView(result.research);
    const roles: Record<string, Role> = {};
    const out: MapView['links'] = [];
    const visible = new Set(data.companies.filter(c => (c.origin === 'DEMO') === (mode === 'demo')).map(c=>c.id));
    const source = result.sourceCompanyId && visible.has(result.sourceCompanyId) ? result.sourceCompanyId : null;
    for (const c of [...(result.candidates ?? [])].reverse()) {
      if(!visible.has(c.companyId)) continue;
      roles[c.companyId] = c.status === 'ELIGIBLE' ? 'eligible' : c.status === 'NEEDS_REVIEW' ? 'review' : 'rejected';
      if (c.status !== 'REJECTED' && source) {
        const [from, to] = result.direction === 'find_buyers' ? [source, c.companyId] : [c.companyId, source];
        out.push({ id: c.listingId, from, to, review: c.status === 'NEEDS_REVIEW' });
      }
    }
    if (source) roles[source] = 'source';
    const who = result.direction === 'find_buyers' ? 'alıcı' : 'tedarikçi';
    return { roles, links: out.slice(-5), focus: [...(source ? [source] : []), ...result.authorizedEntityIds.filter(id=>visible.has(id))], legend: [['source', 'Firmam'], ['eligible', `Uygun ${who}`], ['review', 'İnceleme gerekli'], ['rejected', 'Elendi']] };
  }
  if (result?.energy) {
    const list = result.energy?.perCompany ?? [];
    const max = Math.max(1, ...list.map((c) => c.kwh));
    const roles: Record<string, Role> = mode === 'demo' ? Object.fromEntries(data.companies.filter((c) => c.origin === 'DEMO').map((c) => [c.id, 'nodata'])) : {};
    for (const c of list) roles[c.companyId] = c.kwh > max * 0.66 ? 'high' : c.kwh > max * 0.33 ? 'mid' : 'low';
    return { roles, links: [], focus: list.slice(0,10).map(c=>c.companyId), legend: [['low', 'Düşük'], ['mid', 'Orta'], ['high', 'Yüksek'], ['nodata', 'Veri yok']] };
  }
  if (result?.intent === 'ecosystem_query') {
    const { sector } = result;
    const ids = sector ? data.companies.filter((c) => c.sector?.includes(sector)).map((c) => c.id) : result.authorizedEntityIds;
    return { roles: Object.fromEntries(ids.map((id) => [id, 'eligible'])), links: [], focus: ids.slice(0,12), legend: [['eligible', 'Sonuçtaki firmalar']] };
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
  return <Workspace key={[zone.id,me.userId,me.companyId].join('/')} zoneId={zone.id} companyId={me.companyId} sim={sim} />;
}

function Workspace({ zoneId, companyId, sim }: { zoneId: string; companyId: string | null; sim: boolean }) {
  const { me, zones, zone, setZone } = useSession();
  const router=useRouter();
  const previousPanel=useRef(sim);
  const [surface,setSurface] = useState<'map'|'results'>('map');
  const [turns,setTurns] = useState<{question:string;answer?:string}[]>([]);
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
  const restart=useCallback((next?:Thread)=>{
    abort.current?.abort(); abort.current=null;
    setThread(next); setBusy(false); setError(''); setConflict(false); setHistoryOpen(false);
    setResult(null); setSelected(null); setComparing(false); setMode('schematic'); setTurns([]); setSurface('map');
  },[]);
  useEffect(()=>{if(previousPanel.current && !sim) restart();previousPanel.current=sim;},[sim,restart]);
  const goHome=()=>{restart();router.replace('/app');};
  const ask = async (text: string, allowExternalAI=false) => {
    if (busy || conflict) return;
    abort.current?.abort();
    const current = (abort.current = new AbortController());
    if (!sim) router.replace('/app?panel=sim');
    setBusy(true); setError(''); setTurns(v=>[...v,{question:text}]);
    try {
      const response = await api<AssistantResult>('/assistant/query', {
        body: { zoneId, text, allowExternalAI, conversationId: thread?.id, expectedRevision: thread?.revision }, signal: current.signal });
      if(current.signal.aborted || abort.current!==current) return;
      const r=readResult(response,zoneId,thread);
      setThread({id:r.conversationId,revision:r.revision});
      setShowLinks(true); setComparing(false);
      setResult(r); setSelected(null);
      setTurns(v=>v.map((turn,i)=>i===v.length-1?{...turn,answer:r.message}:turn));
      setSurface(r.intent==='symbiosis' || !!r.energy || r.intent==='energy_analysis' || r.intent==='ecosystem_query' || (r.intent==='resource_match' && /harita|ilişki/i.test(text)) || r.intent==='search_available_capacity' ? 'map' : 'results');
      // İlan ve ölçümler yalnız örnek firmalardaysa örnek senaryo, değilse bütün firmaların göründüğü temsili yerleşim açılır.
      const main = r.candidates?.length ? r.candidates.map((c) => c.companyId) : (r.energy?.perCompany.map((c) => c.companyId) ?? []);
      const origins = new Map(map.data?.companies.map((c) => [c.id, c.origin]));
      const targets=main.length?main:r.authorizedEntityIds;
      setMode(m=>r.research?.length ? 'schematic' : targets.length && targets.every(id=>origins.get(id)==='DEMO') ? 'demo' : m==='demo'?'schematic':m);
    } catch (e) {
      if(current.signal.aborted || abort.current!==current) return;
      setTurns(v=>v.map((turn,i)=>i===v.length-1?{...turn,answer:'Yanıt alınamadı.'}:turn));
      if(e instanceof ApiError && e.status===409) {setConflict(true);setError('Konuşma değişti. Son mesajları kontrol edip yeniden gönderin.');}
      else setError(message(e));
    } finally { if (abort.current === current) setBusy(false); }
  };
  const energy = result?.energy;
  const picked = map.data?.companies.find((c) => c.id === selected);
  const profile = useApi<Company>(picked ? `/companies/${picked.id}` : null);
  const relations = useMemo(() => (picked && profile.data ? profile.data.relations : []), [picked, profile.data]);
  const view = useMemo(() => (map.data ? buildView(map.data, result, mode, selected, relations) : null), [map.data, result, mode, selected, relations]);
  const firms = useMemo(() => map.data?.companies.filter((c) => c.origin !== 'DEMO') ?? [], [map.data]);
  const hasDemo = !!map.data && firms.length < map.data.companies.length;
  const mapped = firms.filter((c) => c.location === 'mapped_footprint').length;
  const choose = (id: string | null) => { setSelected(id); const c=map.data?.companies.find(x=>x.id===id); if(!c)return;
    if(c.origin==='DEMO') setMode('demo'); else if(mode==='demo'||(mode==='geo'&&c.location!=='mapped_footprint')) setMode('schematic'); };
  const mapSelect=(id:string)=>{choose(id);setSurface('map');};
  const chatActive = !!result || !!thread || turns.length > 0 || sim;
  // Gerçek firmaların haritasında örnek ilanlar değil, araştırma ilişkileri anlatılır.
  const studied = mode !== 'demo' && result?.intent === 'resource_match' && !!result.research?.length && !(result.candidates ?? []).some(c=>c.origin!=='DEMO');
  // Sonuçtaki araştırma firmalarının çoğunun gerçek konumu yok; temsili görünüm kullanıcıya önerilir.
  const offer = mode !== 'schematic' && (picked ? picked.origin !== 'DEMO' && picked.location !== 'mapped_footprint' : !!result?.research?.length || (result?.intent === 'ecosystem_query' && firms.length > 0));
  const pickedEnergy = energy?.perCompany.find((c) => c.companyId === selected);
  const open = result?.candidates?.filter((c) => c.status !== 'REJECTED') ?? [];

  const command = <CommandBar key={thread?.id ?? 'new'} active={!!thread} onNew={()=>restart()} onHistory={()=>setHistoryOpen(true)} busy={busy} onSubmit={ask} onAbort={() => abort.current?.abort()} />;
  const quick = [
    ['500 kg alüminyum için uygun alıcıları göster','layers','Kaynak bul'],
    ['Bölgedeki potansiyel simbiyoz ilişkilerini haritada göster','network','Firma ilişkileri'],
    ['Son 7 gün enerji tüketimini analiz et','bolt','Enerjiyi analiz et'],
    ['Firmaları göster','search','Firmaları keşfet'],
    ['Uygun makine kapasitesi göster','gear','Makine kapasitesi'],
    ['Çevresel etki ve karbon tahminlerini göster','chart','Karbon ve etki'],
  ] as const;
  const quickButtons=<div className="flex flex-wrap gap-2">{quick.map(([q,icon,label])=><button key={label} disabled={busy||conflict} type="button" onClick={()=>ask(q)} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-primary hover:bg-blue-50 disabled:opacity-50"><Icon name={icon} size={15}/>{label}</button>)}</div>;
  const mapFrame=<section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white">
    <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3"><h2 className="flex items-center gap-2 font-bold"><Icon name="network" size={19}/> Endüstriyel Ağ</h2><span className="max-w-[50%] truncate text-xs text-muted">{zone.name}</span></div>
    <div className="relative h-[clamp(380px,58dvh,700px)] shrink-0 overflow-hidden">
        <Async state={map}>{(data) => data.zone.demoScene !== 'aosb' || !view ? <NoGeometry data={data} result={result} /> : (
          <IndustrialMap data={data} mode={mode} view={view} selected={selected} own={companyId} onSelect={choose} showLinks={showLinks} framed>
            <div data-map-overlay className="absolute left-3 top-3 w-[min(220px,62%)] max-h-[45%] overflow-y-auto rounded-xl bg-white p-2.5 shadow-md">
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
                {result && <button type="button" onClick={goHome} className="flex min-h-9 items-center gap-1 text-sm font-bold text-primary"><Icon name="back" size={16} />Genel görünüme dön</button>}
              </>}
              {offer && <button type="button" onClick={() => setMode('schematic')} className="mt-1 min-h-10 w-full rounded-lg bg-primary px-3 text-sm font-bold text-white">Ağ görünümünde aç</button>}
            </div>
          </IndustrialMap>
        )}</Async>
    </div>
  </section>;
  return (
    <div className="flex min-h-dvh min-w-0 flex-col gap-4 px-3 py-4 sm:px-5 lg:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{chatActive ? 'SİM Asistan' : 'Merhaba, '+me.name.split(' ')[0]}</h1>
        <div className="flex min-w-0 items-center gap-3"><label className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm"><Icon name="pin" size={17}/><span className="sr-only">Ana sayfa bölgesi</span><select value={zone.id} onChange={e=>setZone(e.target.value)} className="min-h-10 max-w-[50vw] min-w-0 truncate bg-transparent font-semibold">{zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label><Link href="/app/ayarlar" aria-label="Hesabım" className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{me.name.split(' ').filter(Boolean).slice(0,2).map(n=>n[0]?.toUpperCase()).join('')}</Link></div>
      </header>
      {!chatActive ? <>
        <section className="space-y-3 rounded-xl border border-line bg-white p-3">{command}{quickButtons}</section>
        {error && <ErrorBox error={error}/>}
        <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
          {mapFrame}
          <aside className="min-w-0 max-h-[calc(clamp(380px,58dvh,700px)+55px)] overflow-y-auto rounded-xl border border-line bg-white p-4">
            {firms.length > 0 && <div role="group" aria-label="Panel" className="mb-4 flex rounded-lg bg-canvas p-1 text-sm font-bold">{([['you', 'Senin için'], ['firms', `Firmalar (${firms.length})`]] as const).map(([t,label])=><button key={t} type="button" aria-pressed={tab===t} onClick={()=>setTab(t)} className={`min-h-9 flex-1 rounded-md ${tab===t?'bg-white text-ink shadow-sm':'text-muted'}`}>{label}</button>)}</div>}
            {picked ? <><div className="mb-2 flex justify-end"><button type="button" className="text-xs font-semibold text-primary" onClick={()=>setSelected(null)}>Seçimi kapat</button></div><SelectedCompany picked={picked} company={profile.data} loading={profile.loading} select={choose}/>{profile.error&&<ErrorBox error={profile.error.message} retry={profile.reload}/>}</> : tab==='firms' && firms.length>0 ? <CompanyList companies={firms} selected={selected} onSelect={choose}/> : <><ForYou companyId={companyId}/><div className="mt-5 space-y-2 border-t border-line pt-4">{([['/app/ortak-satin-alma','layers','Ortak satın alma'],['/app/operasyonlar?sekme=kapasite','gear','Makine ve kapasite'],['/app/operasyonlar','truck','Operasyonlar']] as const).map(([href,icon,label])=><Link key={href} href={href} className="flex w-full items-center gap-3 rounded-lg border border-line p-3 text-left text-sm font-semibold hover:bg-blue-50"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary"><Icon name={icon}/></span><span className="flex-1">{label}</span><Icon name="right" size={16}/></Link>)}</div></>}
          </aside>
        </div>
        {map.data && <div className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-3">{[['network',firms.length,'Araştırma ve firma kayıtları'],['pin',mapped,'Kaynaklı bina konumu'],['layers',map.data.companies.length-firms.length,'Örnek firma']] .map(([icon,value,label])=><div key={String(label)} className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary"><Icon name={icon as 'network'|'pin'|'layers'}/></span><div><p className="text-xl font-extrabold">{num(Number(value),0)}</p><p className="text-xs text-muted">{label}</p></div></div>)}</div>}
      </> : <div className="grid min-w-0 flex-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)] 2xl:grid-cols-[320px_minmax(0,1fr)]">
        <section className="flex min-w-0 flex-col rounded-xl border border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="font-bold">Sohbet</h2><button type="button" onClick={()=>restart()} className="text-sm font-semibold text-primary">+ Yeni</button></div>
          <div className="min-h-48 flex-1 space-y-4 overflow-y-auto p-4 lg:max-h-[55dvh]" aria-live="polite">
            {turns.length===0 && <p className="text-sm text-muted">Bölgeniz, kaynaklar veya üretim hakkında soru sorun.</p>}
            {turns.map((t,i)=><div key={i} className="space-y-3"><div className="ml-5 rounded-xl bg-blue-50 p-3 text-sm"><p className="mb-1 text-xs font-bold text-primary">Siz</p>{t.question}</div>{t.answer && <div className="mr-3 rounded-xl bg-canvas p-3 text-sm"><p className="mb-1 text-xs font-bold">SİM</p>{t.answer}</div>}</div>)}
            {busy && <p role="status" className="text-xs text-muted">Yetkili veriler inceleniyor…</p>}{result && <p className="text-xs text-muted">Yanıtın ayrıntıları sağdaki sonuç alanında.</p>}
            {error && <ErrorBox error={error}/>}
            {conflict && <Button onClick={()=>setHistoryOpen(true)}>Güncel konuşmayı yükle</Button>}
          </div>
          <div className="space-y-2 border-t border-line p-3">{command}<div className="max-h-28 overflow-y-auto">{quickButtons}</div></div>
        </section>
        <section className="min-w-0 rounded-xl border border-line bg-white p-3 sm:p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line"><div role="group" aria-label="Sonuç görünümü" className="flex gap-2">{([['map','Harita'],['results','Sonuçlar']] as const).map(([key,label])=><button key={key} type="button" aria-pressed={surface===key} onClick={()=>setSurface(key)} className={`border-b-2 px-3 py-3 text-sm font-bold ${surface===key?'border-primary text-primary':'border-transparent text-muted'}`}>{label}</button>)}</div><button type="button" onClick={goHome} className="text-xs font-semibold text-primary">Genel görünüme dön</button></div>
          {surface==='map' && <div className="grid min-w-0 items-start gap-3 2xl:grid-cols-[minmax(0,1fr)_300px]">{mapFrame}<aside className="min-w-0 space-y-3 2xl:max-h-[calc(clamp(380px,58dvh,700px)+55px)] 2xl:overflow-y-auto">{picked && <SelectedCompany picked={picked} company={profile.data} loading={profile.loading} select={mapSelect}/>} {result && <><div className="rounded-xl border border-line p-3"><h2 className="font-bold">{result.title}</h2><p className="mt-1 text-sm text-muted">{result.summary}</p><button type="button" className="mt-2 text-sm font-semibold text-primary" onClick={()=>setSurface('results')}>Tüm analiz ve sonuçlar →</button></div><SimVisuals result={result} select={mapSelect}/>{!result.energy&&!result.candidates?.length&&!result.research?.length&&!result.companies?.length&&<Results result={result} select={mapSelect}/>}</>}</aside></div>}
          {result && surface==='results' && <div className="mt-4 space-y-3" aria-live="polite" aria-busy={busy}>
            <h2 className="text-xl font-bold">{studied ? `${result.material?.name.replace(' (demo)', '') ?? 'Malzeme'}: olası bağlantılar` : result.title}</h2>
            <p className="mt-2 text-sm text-muted">{studied ? 'Ekip araştırmasından gelen, doğrulanmamış aday ilişkiler. Haritada öncelikli beşi gösteriliyor.' : result.summary}</p>
            <Results result={result} select={mapSelect}/>{result.intent==='symbiosis' && <ButtonLink href="/app/simbiyoz">Tüm adayları incele</ButtonLink>}
            {energy && energy.totalKwh===null && <Empty>Bu dönemde ölçüm yok.</Empty>}
            {energy && energy.totalKwh!==null ? <EnergyDashboard e={energy}/> : <SimVisuals result={result} select={mapSelect}/>}

            {!studied && !!result.missingFields?.length && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Eksik bilgi: {result.missingFields.join(', ')}. Bu bilgiler tamamlanmadan eşleşme kesinleşmez.</p>}
            {studied && !!result.candidates?.some(c=>c.origin==='DEMO') && <div className="mb-3 [&>*]:w-full"><Button variant="secondary" onClick={() => setMode('demo')}>Örnek ilan sonuçlarını göster</Button></div>}
            {!studied && !!result.candidates?.length && <ul className="space-y-3">{result.candidates.map((c) => <CandidateCard key={c.listingId} c={c} active={c.companyId === selected} onSelect={() => mapSelect(c.companyId)} wide />)}</ul>}
            {!!result.research?.length && <>{!studied && <h3 className="mb-2 mt-4 font-semibold">Araştırma adayları</h3>}<ul className="space-y-2">{result.research.map((r) => <RelationItem key={r.id} r={r} select={mapSelect} />)}</ul></>}
            <div className="mt-4 space-y-2 [&>*]:w-full">
              {!studied && open.length > 1 && <Button onClick={() => setComparing(true)}>Adayları karşılaştır</Button>}
              {result.draft && <ButtonLink variant="secondary" href={`/app/pazar/yeni?${new URLSearchParams({ tur: result.draft.kind, malzeme: result.draft.materialId, malzemeAdi: result.draft.materialName, miktar: result.draft.quantity, birim: result.draft.unit, baslik: result.draft.title })}`}>İlan taslağı oluştur</ButtonLink>}
              {isId(result.sourceListingId) && <ButtonLink variant="secondary" href={`/app/pazar/${result.sourceListingId}`}>Kaynak ilanımı aç</ButtonLink>}
              {result.intent === 'energy_analysis' && <ButtonLink variant="secondary" href="/app/analitik">Ayrıntılı analiz</ButtonLink>}
              {result.operations && <ButtonLink href="/app/operasyonlar">Operasyonlara git</ButtonLink>}{['search_available_capacity','capacity','get_my_reservations','reservation_draft'].includes(result.intent) && <ButtonLink href="/app/operasyonlar?sekme=kapasite">Makine ve kapasiteye git</ButtonLink>}
            </div>
            {result.companies && <><ul className="divide-y divide-line">{result.companies.slice(0, 12).map((c) => <li key={c.id}><Link href={`/app/firmalar/${c.id}`} className="block py-2.5 text-sm hover:text-primary"><span className="font-medium">{c.name}</span><span className="block text-muted">{c.sector}</span></Link></li>)}</ul>{(result.total ?? 0) > 12 && <Link href={`/app/firmalar${result.sector ? `?sektor=${encodeURIComponent(result.sector)}` : ''}`} className="mt-2 inline-block text-sm font-semibold text-primary">Tümünü göster ({result.total})</Link>}</>}
            {(result.intent === 'unsupported' || result.intent === 'chat') && <ul className="space-y-2">{result.suggestions.map((s) => <li key={s}><Button variant="secondary" className="w-full !justify-start text-left" onClick={() => ask(s)}>{s}</Button></li>)}</ul>}
          {!studied && open.length>1 && <section className="mt-5 rounded-xl border border-line p-4"><h3 className="mb-3 font-bold">Karşılaştırma (özet)</h3><Comparison items={open.slice(0,4)}/></section>}
          </div>}
          {!result && surface==='results' && <Empty>Sonuçlarınız burada görüntülenecek.</Empty>}
        </section>
      </div>}
      {historyOpen && <History active={thread?.id} zoneId={zoneId} close={()=>setHistoryOpen(false)} resume={restart}/>}
      {comparing && <Dialog wide title="Aday karşılaştırması" onClose={()=>setComparing(false)}><Comparison items={open.slice(0,4)}/></Dialog>}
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
    <section className="h-full overflow-auto bg-white p-5">
      <h2 className="text-lg font-semibold">{data.zone.name}</h2>
      <p className="mb-3 mt-1 max-w-prose text-sm text-muted">Bu bölgedeki {data.missingLocation} firmanın tesis koordinatı henüz doğrulanmadı. Tahmini konum göstermemek için firmalar liste olarak sunuluyor.</p>
      <Async state={firms}>{(p) => <><ul className="grid gap-x-6 sm:grid-cols-2">{p.items.map((c) => <li key={c.id} className="border-b border-line"><Link href={`/app/firmalar/${c.id}`} className={`block py-2.5 text-sm hover:text-primary ${highlighted.has(c.id) ? 'font-bold text-primary' : ''}`}>{c.name}<span className="block font-normal text-muted">{c.sector ?? 'Sektör bilinmiyor'}{c.relationCount > 0 && `, ${c.relationCount} aday ilişki`}</span></Link></li>)}</ul><div className="mt-4"><ButtonLink variant="secondary" href="/app/firmalar">Tüm firmalar ({p.total})</ButtonLink></div></>}</Async>
    </section>
  );
}
