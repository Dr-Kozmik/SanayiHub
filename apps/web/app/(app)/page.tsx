'use client';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { CandidateCard, Comparison, RelationItem } from '@/components/candidates';
import { CommandBar } from '@/components/command-bar';
import { EnergyChart } from '@/components/energy-chart';
import { Icon } from '@/components/icons';
import { IndustrialMap, type MapView, type Role } from '@/components/industrial-map';
import { useSession } from '@/components/session';
import { Async, Badge, Button, ButtonLink, Dialog, Empty, ErrorBox, MatchBadge, OriginBadge } from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { num } from '@/lib/format';
import type { AssistantResult, MapData, Match, Page, Origin } from '@/lib/types';

function buildView(data: MapData, result: AssistantResult | null): MapView {
  const links = data.connections.features.map(({ properties: p }) => ({ id: p.matchId, from: p.sourceId, to: p.targetId, review: p.status !== 'ELIGIBLE' }));
  if (result?.intent === 'resource_match') {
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
    return { roles, fallback: 'muted', links: out, focus: [...(result.sourceCompanyId ? [result.sourceCompanyId] : []), ...result.authorizedEntityIds], legend: [['source', 'Firmam'], ['eligible', `Uygun ${who}`], ['review', 'İnceleme gerekli'], ['rejected', 'Elendi']] };
  }
  if (result?.intent === 'energy_analysis') {
    const list = result.energy?.perCompany ?? [];
    const max = Math.max(1, ...list.map((c) => c.kwh));
    return { roles: Object.fromEntries(list.map((c) => [c.companyId, c.kwh > max * 0.66 ? 'high' : c.kwh > max * 0.33 ? 'mid' : 'low'])), fallback: 'nodata', links: [], focus: [], legend: [['low', 'Düşük'], ['mid', 'Orta'], ['high', 'Yüksek'], ['nodata', 'Veri yok']] };
  }
  if (result?.intent === 'ecosystem_query') {
    const ids = new Set(result.authorizedEntityIds);
    return { roles: Object.fromEntries([...ids].map((id) => [id, 'eligible'])), fallback: 'muted', links: links.filter((l) => ids.has(l.from) || ids.has(l.to)), focus: result.sector ? [...ids] : [], legend: [['eligible', 'Sonuçtaki firmalar'], ['muted', 'Diğer']] };
  }
  return { roles: {}, fallback: 'default', links, focus: [], legend: [] };
}

export default function Home() {
  const { zone, me } = useSession();
  // Bölge değişince sorgu ve seçim sıfırlanır.
  return <Workspace key={zone.id} zoneId={zone.id} companyId={me.companyId} />;
}

function Workspace({ zoneId, companyId }: { zoneId: string; companyId: string | null }) {
  const map = useApi<MapData>(`/zones/${zoneId}/map`);
  const [result, setResult] = useState<AssistantResult | null>(null);
  const [history, setHistory] = useState<AssistantResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [showLinks, setShowLinks] = useState(true);
  const [comparing, setComparing] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const ask = async (text: string) => {
    abort.current?.abort();
    const current = (abort.current = new AbortController());
    setBusy(true); setError('');
    try {
      const r = await api<AssistantResult>('/assistant/query', { body: { zoneId, text }, signal: current.signal });
      setResult(r); setSelected(null); setHistory((h) => [r, ...h.filter((x) => x.query !== r.query)].slice(0, 5));
    } catch (e) { if ((e as Error).name !== 'AbortError') setError(message(e)); } finally { if (abort.current === current) setBusy(false); }
  };
  const view = useMemo(() => (map.data ? buildView(map.data, result) : null), [map.data, result]);
  const energy = result?.intent === 'energy_analysis' ? result.energy : undefined;
  const picked = map.data?.facilities.features.find((f) => f.properties.companyId === selected)?.properties;
  const pickedEnergy = energy?.perCompany.find((c) => c.companyId === selected);
  const open = result?.candidates?.filter((c) => c.status !== 'REJECTED') ?? [];

  return (
    <div className="relative flex flex-col gap-3 xl:block xl:h-[calc(100dvh-4rem)]">
      <div className="z-10 flex flex-col gap-2 px-4 xl:absolute xl:left-4 xl:right-[380px] xl:top-4 xl:px-0">
        <CommandBar busy={busy} onSubmit={ask} onAbort={() => abort.current?.abort()} />
        <div data-map-overlay className="flex w-fit flex-wrap gap-2">
          {([['500 kg alüminyum için uygun alıcıları göster', 'layers', 'Kaynak bul', '#ff7a59'], ['Son 7 gün enerji tüketimini analiz et', 'bolt', 'Enerjiyi analiz et', '#f5a300'], ['Metal sektöründeki firmaları göster', 'network', 'Metal firmaları', '#0f9f8f']] as const).map(([q, icon, label, color]) => (
            <button key={label} type="button" onClick={() => ask(q)} className="flex min-h-10 items-center gap-2 rounded-full bg-white py-1 pl-1.5 pr-4 text-sm font-semibold shadow-md hover:bg-canvas"><span className="grid size-7 place-items-center rounded-full text-white" style={{ background: color }}><Icon name={icon} size={16} /></span>{label}</button>))}
        </div>
        {error && <ErrorBox error={error} />}
      </div>
      <div className="h-[62dvh] min-h-96 xl:absolute xl:inset-0 xl:h-auto">
        <Async state={map}>{(data) => data.facilities.features.length === 0 || !view ? <NoGeometry data={data} result={result} /> : (
          <IndustrialMap data={data} view={view} selected={selected} own={companyId} onSelect={setSelected} showLinks={showLinks}>
            <div data-map-overlay className="absolute left-3 top-3 max-w-64 rounded-2xl bg-white px-4 py-3 shadow-md xl:left-4 xl:top-32">
              {picked ? <>
                <div className="flex items-start justify-between gap-2"><p className="font-bold">{picked.name}</p><button type="button" aria-label="Seçimi kapat" onClick={() => setSelected(null)} className="-mr-1 grid size-7 shrink-0 place-items-center rounded hover:bg-canvas"><Icon name="close" size={16} /></button></div>
                <p className="mb-1 text-sm text-muted">{picked.sector ?? 'Sektör bilinmiyor'}</p><OriginBadge origin={picked.origin} />
                {energy && <p className="mt-1 text-sm">{pickedEnergy ? `${num(pickedEnergy.kwh / 1000, 1)} MWh, tepe ${num(pickedEnergy.peakKw, 0)} kW` : 'Enerji ölçümü yok'}</p>}
                <Link href={`/firmalar/${picked.companyId}`} className="mt-1 flex min-h-9 items-center text-sm font-bold text-primary">Profili aç</Link>
              </> : <>
                <p className="font-bold">{result ? { resource_match: 'Kaynak eşleşmeleri', energy_analysis: 'Enerji görünümü', ecosystem_query: 'Firma sonuçları' }[result.intent as string] ?? data.zone.name : data.zone.name}</p>
                {!energy && <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={showLinks} onChange={(e) => setShowLinks(e.target.checked)} className="size-4 accent-primary" />Bağlantılar</label>}
                {result && <button type="button" onClick={() => { setResult(null); setSelected(null); }} className="flex min-h-9 items-center gap-1 text-sm font-bold text-primary"><Icon name="back" size={16} />Genel görünüme dön</button>}
              </>}
            </div>
          </IndustrialMap>
        )}</Async>
      </div>
      <aside aria-live="polite" aria-busy={busy} className="z-10 mx-4 overflow-auto rounded-2xl bg-white p-5 shadow-lg xl:absolute xl:right-4 xl:top-4 xl:max-h-[calc(100%-2rem)] xl:mx-0 xl:w-[348px]">
          {!result ? <ForYou companyId={companyId} /> : <>
            <h2 className="text-xl font-bold">{result.title}</h2>
            <p className="mt-2 text-sm text-muted">{result.summary}</p>
            <div className="my-3"><Badge>{result.provider === 'gemini' ? 'Niyet: Gemini, sonuç: kural tabanlı' : 'Kural tabanlı'}</Badge></div>
            {energy?.totalKwh ? <div className="mb-4">
              <div className="flex items-end justify-between gap-2"><p className="text-4xl font-extrabold tracking-tight">{num(energy.totalKwh / 1000, 1)} <span className="text-lg">MWh</span></p>{energy.origins.map((o) => <OriginBadge key={o} origin={o} />)}</div>
              <p className="mb-3 text-sm text-muted">Toplam elektrik, {energy.days} gün</p>
              <EnergyChart daily={energy.daily} />
              <p className="mt-2 text-xs text-muted">{energy.companyCount} firmanın {energy.measuredCount} tanesinde ölçüm var.</p>
              {energy.anomalies.length > 0 && <div className="mt-4 rounded-xl bg-amber-100 p-3 text-sm text-amber-950"><p className="font-bold">Dikkat gerektirenler</p><ul className="mt-1 space-y-1.5">{energy.anomalies.map((a) => <li key={a.companyId + a.type}><button type="button" className="text-left hover:underline" onClick={() => setSelected(a.companyId)}><b>{a.name}:</b> {a.detail}</button></li>)}</ul></div>}
            </div> : null}
            {!!result.missingFields?.length && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Eksik bilgi: {result.missingFields.join(', ')}. Bu bilgiler tamamlanmadan eşleşme kesinleşmez.</p>}
            {!!result.candidates?.length && <ul className="space-y-3">{result.candidates.map((c) => <CandidateCard key={c.listingId} c={c} active={c.companyId === selected} onSelect={() => setSelected(c.companyId)} />)}</ul>}
            {!!result.research?.length && <><h3 className="mb-2 mt-4 font-semibold">Araştırma adayları</h3><ul className="space-y-2">{result.research.map((r) => <RelationItem key={r.id} r={r} />)}</ul></>}
            <div className="mt-4 space-y-2 [&>*]:w-full">
              {open.length > 1 && <Button onClick={() => setComparing(true)}>Adayları karşılaştır</Button>}
              {result.draft && <ButtonLink variant="secondary" href={`/pazar/yeni?${new URLSearchParams({ tur: result.draft.kind, malzeme: result.draft.materialId, malzemeAdi: result.draft.materialName, miktar: result.draft.quantity, birim: result.draft.unit, baslik: result.draft.title })}`}>İlan taslağı oluştur</ButtonLink>}
              {result.sourceListingId && <ButtonLink variant="secondary" href={`/pazar/${result.sourceListingId}`}>Kaynak ilanımı aç</ButtonLink>}
              {result.intent === 'energy_analysis' && <ButtonLink variant="secondary" href="/analitik">Ayrıntılı analiz</ButtonLink>}
              {result.operations && <ButtonLink href="/operasyonlar">Operasyonlara git</ButtonLink>}
            </div>
            {result.companies && <><ul className="divide-y divide-line">{result.companies.slice(0, 12).map((c) => <li key={c.id}><Link href={`/firmalar/${c.id}`} className="block py-2.5 text-sm hover:text-primary"><span className="font-medium">{c.name}</span><span className="block text-muted">{c.sector}</span></Link></li>)}</ul>{(result.total ?? 0) > 12 && <Link href={`/firmalar${result.sector ? `?sektor=${encodeURIComponent(result.sector)}` : ''}`} className="mt-2 inline-block text-sm font-semibold text-primary">Tümünü göster ({result.total})</Link>}</>}
            {result.intent === 'unsupported' && <ul className="space-y-2">{result.suggestions.map((s) => <li key={s}><Button variant="secondary" className="w-full !justify-start text-left" onClick={() => ask(s)}>{s}</Button></li>)}</ul>}
            {history.length > 1 && <details className="mt-5 border-t border-line pt-3 text-sm"><summary className="min-h-8 font-medium">Önceki sorgular</summary><ul>{history.filter((h) => h.query !== result.query).map((h) => <li key={h.query}><button type="button" className="min-h-9 text-left text-primary hover:underline" onClick={() => { setResult(h); setSelected(null); }}>{h.query}</button></li>)}</ul></details>}
          </>}
      </aside>
      {comparing && <Dialog wide title="Aday karşılaştırması" onClose={() => setComparing(false)}><Comparison items={open.slice(0, 4)} /></Dialog>}
    </div>
  );
}

function ForYou({ companyId }: { companyId: string | null }) {
  const matches = useApi<Match[]>(companyId ? '/matches' : null);
  return <><h2 className="mb-3 text-xl font-bold">Senin için</h2>
    {!companyId ? <><p className="mb-4 text-sm text-muted">Bölge yöneticisi hesabında firmaya özel fırsat gösterilmez.</p><ButtonLink href="/yonetim">Bölge yönetimini aç</ButtonLink></> : (
      <Async state={matches}>{(all) => { const list = all.filter((m) => m.status !== 'REJECTED').slice(0, 3); return list.length ? <>
        <ul className="space-y-3">{list.map((m) => { const other = m.supply.companyId === companyId ? m.need : m.supply; return (
          <li key={m.id}><Link href={`/pazar/${other.id}`} className="block rounded-xl border border-line p-3 hover:border-primary"><span className="font-semibold">{other.title}</span><span className="mb-2 block text-sm text-muted">{other.company.name}, {num(other.quantity)} {other.unit}</span><span className="flex gap-1.5"><MatchBadge status={m.status} /><OriginBadge origin={other.origin} /></span></Link></li>); })}</ul>
        <Link href="/pazar?sekme=eslesme" className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-primary">Tüm eşleşmeler</Link></>
        : <><Empty>Henüz eşleşme yok. Elinizdeki kaynağı veya ihtiyacınızı ekleyin.</Empty><ButtonLink href="/pazar/yeni">İlan ekle</ButtonLink></>; }}</Async>)}</>;
}

/** Doğrulanmış koordinat yoksa sahte işaret koymak yerine kayıtlar listelenir. */
function NoGeometry({ data, result }: { data: MapData; result: AssistantResult | null }) {
  const firms = useApi<Page<{ id: string; name: string; sector: string | null; origin: Origin; relationCount: number }>>(`/companies?zoneId=${data.zone.id}&pageSize=40`);
  const highlighted = new Set([...(result?.authorizedEntityIds ?? []), ...(result?.research ?? []).flatMap((r) => [r.giver.id, r.receiver.id])]);
  return (
    <section className="h-full overflow-auto bg-white p-5 xl:pb-6 xl:pr-[390px] xl:pt-36">
      <h2 className="text-lg font-semibold">{data.zone.name}</h2>
      <p className="mb-3 mt-1 max-w-prose text-sm text-muted">Bu bölgedeki {data.missingLocation} firmanın tesis koordinatı henüz doğrulanmadı. Tahmini konum göstermemek için firmalar liste olarak sunuluyor.</p>
      <Async state={firms}>{(p) => <><ul className="grid gap-x-6 sm:grid-cols-2">{p.items.map((c) => <li key={c.id} className="border-b border-line"><Link href={`/firmalar/${c.id}`} className={`block py-2.5 text-sm hover:text-primary ${highlighted.has(c.id) ? 'font-bold text-primary' : ''}`}>{c.name}<span className="block font-normal text-muted">{c.sector ?? 'Sektör bilinmiyor'}{c.relationCount > 0 && `, ${c.relationCount} aday ilişki`}</span></Link></li>)}</ul><div className="mt-4"><ButtonLink variant="secondary" href="/firmalar">Tüm firmalar ({p.total})</ButtonLink></div></>}</Async>
    </section>
  );
}
