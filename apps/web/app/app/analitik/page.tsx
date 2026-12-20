'use client';
import { ActivityPreview } from '@/components/activity-preview';
import { SectionTitle } from '@/components/detail-ui';
import { Overview } from '@/components/overview';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Monthly } from '@/components/monthly';
import { impactExample } from '@/lib/impact-example';
import {
  EnergyDashboard,
  FacilityConsumption,
  sortFacilities,
} from '@/components/energy-dashboard';
import { useSession } from '@/components/session';
import {
  Async,
  Button,
  Empty,
  ErrorBox,
  Field,
  inputClass,
  OriginBadge,
  PageHeader,
  Panel,
  Tabs,
} from '@/components/ui';
import { api, message, useApi } from '@/lib/api';
import { money, num, toMinor } from '@/lib/format';
import type { Energy, Origin } from '@/lib/types';

export default function Analytics() {
  return (
    <Suspense>
      <AnalyticsContent />
    </Suspense>
  );
}
function AnalyticsContent() {
  const { me, zone } = useSession();
  const router = useRouter();
  const start = useSearchParams().get('sekme');
  type Tab = 'enerji' | 'aktar' | 'aylik';
  const canReport =
    !!me.companyId && (me.isCompanyAdmin || me.specialty === 'ENERGY');
  const showImpact = !!me.companyId || process.env.NODE_ENV === 'development';
  const items: [Tab, string][] = [
    ['enerji', showImpact ? 'Enerji, karbon ve kaynak etkisi' : 'Enerji'],
  ];
  if (canReport)
    items.push(['aylik', 'Aylık göstergeler'], ['aktar', 'Sayaç verisi aktar']);
  const tab: Tab = items.some(([key]) => key === start)
    ? (start as Tab)
    : 'enerji';
  const setTab = (value: Tab) => router.replace('/app/analitik?sekme=' + value);
  return (
    <>
      <PageHeader title="Analitik" />
      <Tabs value={tab} onChange={setTab} items={items} />
      {tab === 'enerji' ? (
        <EnergyView
          zoneId={zone.id}
          companyId={me.companyId}
          showImpact={showImpact}
        />
      ) : tab === 'aylik' && canReport ? (
        <Monthly
          key={me.companyId}
          admin={me.isCompanyAdmin}
          demo={me.company?.origin === 'DEMO'}
        />
      ) : (
        <Import canImport={canReport} />
      )}
    </>
  );
}
function EnergyView({
  zoneId,
  companyId,
  showImpact,
}: {
  zoneId: string;
  companyId: string | null;
  showImpact: boolean;
}) {
  const [days, setDays] = useState(7);
  const energy = useApi<Energy>(
    `/energy/summary?zoneId=${zoneId}&days=${days}`,
  );
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Enerji özeti</h2>
        <div
          role="group"
          aria-label="Enerji dönemi"
          className="flex rounded-xl border border-line bg-white p-1"
        >
          {[1, 7, 14].map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days === d}
              onClick={() => setDays(d)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${days === d ? 'bg-primary text-white' : 'text-muted hover:bg-blue-50'}`}
            >
              Son {d} gün
            </button>
          ))}
        </div>
      </div>
      <Async state={energy}>
        {(e) => (
          <div className="space-y-4">
            {e.totalKwh === null ? (
              <Panel>
                <Empty>Bu bölge için görebileceğiniz enerji ölçümü yok.</Empty>
                <ActivityPreview section="energy" />
              </Panel>
            ) : (
              <EnergyDashboard key={zoneId + days} e={e} summaryOnly />
            )}
          </div>
        )}
      </Async>
      {showImpact && (
        <section
          aria-labelledby="impact-title"
          className="mt-5 space-y-3 border-t border-line pt-5"
        >
          <h2 id="impact-title" className="text-lg font-bold">
            Karbon ve kaynak etkisi
          </h2>
          {companyId ? <Impact key={companyId} /> : <ExampleImpact />}
        </section>
      )}
      {energy.data && (
        <div className="mt-5 space-y-4">
          {energy.data.totalKwh !== null && (
            <FacilityConsumption
              rows={sortFacilities(energy.data.perCompany)}
            />
          )}
          {energy.data.aggregate && (
            <Panel title="Firmaların özel ölçümleri">
              <p className="text-sm text-muted">
                {energy.data.aggregate.suppressed
                  ? `Gizlilik için en az ${energy.data.aggregate.minimum} firma veri paylaşmadan toplam gösterilmez.`
                  : `${energy.data.aggregate.companies} firmanın toplamı ${num(energy.data.aggregate.kwh! / 1000, 2)} MWh.`}
              </p>
            </Panel>
          )}
        </div>
      )}
    </>
  );
}
interface ImpactData {
  deliveredKg: number;
  avoidedKgCo2e: number | null;
  withoutFactor: number;
  items: {
    economic?: { valueMinor: number; currency: string } | null;
    agreementId: string;
    massKg: string;
    avoidedKgCo2e: string | null;
    factorSource: string | null;
    factorVersion: string | null;
    formula: string;
    agreement: {
      offer: { id: string; listing: { title: string; origin: Origin } };
    };
  }[];
}
function Scenario({
  valueMinor,
  currency,
}: {
  valueMinor: number;
  currency: string;
}) {
  const [baseline, setBaseline] = useState('');
  const [extra, setExtra] = useState('');
  const reference = toMinor(baseline),
    costs = toMinor(extra);
  return (
    <details className="mt-3 rounded-xl bg-slate-50 p-3">
      <summary className="cursor-pointer font-medium text-primary">
        Alıcı maliyet senaryosu · {money(valueMinor, currency)} anlaşma tutarı
      </summary>
      <p className="my-2 text-muted">
        Aynı miktar için alternatif toplam maliyetten anlaşma tutarı ile ek
        giderler çıkarılır. Sonuç yalnızca bu ekrandaki varsayımlara dayanır.
        Tahsilat yapılmaz.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={'Alternatif toplam (' + currency + ')'}>
          <input
            className={inputClass}
            inputMode="decimal"
            value={baseline}
            onChange={(e) => setBaseline(e.target.value)}
          />
        </Field>
        <Field label={'Taşıma ve işleme (' + currency + ')'}>
          <input
            className={inputClass}
            inputMode="decimal"
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
          />
        </Field>
      </div>
      <p role="status" className="mt-2 font-semibold">
        {reference === null || costs === null
          ? 'İki tutarı da girin.'
          : 'Tahmini fark ' + money(reference - valueMinor - costs, currency)}
      </p>
    </details>
  );
}
function ImpactMetrics({
  d,
}: {
  d: Pick<ImpactData, 'deliveredKg' | 'avoidedKgCo2e' | 'withoutFactor'> & {
    count: number;
  };
}) {
  return (
    <Overview
      items={[
        {
          title: 'Yeniden kullanım',
          value: num(d.deliveredKg) + ' kg',
          icon: 'layers',
          note: 'Teslim edilen kütle',
        },
        {
          title: 'Önlenen emisyon',
          value: d.avoidedKgCo2e === null ? '—' : num(d.avoidedKgCo2e, 1),
          note: d.avoidedKgCo2e === null ? 'Hesaplanamıyor' : 'Tahmini kg CO₂e',
          icon: 'chart',
        },
        {
          title: 'Katsayısı eksik',
          value: d.withoutFactor,
          icon: 'spark',
          note: 'Hesap dışı işlem',
        },
        {
          title: 'Teslimat',
          value: d.count,
          icon: 'truck',
          note: 'Onaylanan işlem',
        },
      ]}
    />
  );
}

function ExampleImpact() {
  const d = impactExample;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <OriginBadge origin="DEMO" />
        <span>
          Örnek teslimatlar ve katsayılar firma kayıtlarına dahil edilmez.
        </span>
      </div>
      <ImpactMetrics d={{ ...d, count: d.items.length }} />
      <Panel title={<SectionTitle icon="chart">Malzeme dağılımı</SectionTitle>}>
        <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {d.items.map((row) => (
            <li key={row.title}>
              <div className="flex flex-wrap justify-between gap-1 text-sm">
                <b>{row.title}</b>
                <span>{num(row.kg)} kg</span>
              </div>
              <div className="my-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={
                    row.factor === null
                      ? 'h-full bg-slate-400'
                      : 'h-full rounded-full bg-teal-600'
                  }
                  style={{ width: (row.kg * 100) / d.deliveredKg + '%' }}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-1 text-xs text-muted">
                <span>
                  Kütle payı %{num((row.kg * 100) / d.deliveredKg, 1)}
                </span>
                <span>
                  {row.avoidedKgCo2e === null
                    ? 'Katsayı yok'
                    : num(row.kg) +
                      ' × ' +
                      num(row.factor!) +
                      ' = ' +
                      num(row.avoidedKgCo2e) +
                      ' kg CO₂e'}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function Impact() {
  const impact = useApi<ImpactData>('/impact');
  return (
    <Async state={impact}>
      {(d) =>
        d.items.length === 0 ? (
          process.env.NODE_ENV === 'development' ? (
            <ExampleImpact />
          ) : (
            <Panel>
              <Empty>Henüz onaylı teslimat yok.</Empty>
            </Panel>
          )
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {d.items.some(
                (i) => i.agreement.offer.listing.origin === 'DEMO',
              ) && <OriginBadge origin="DEMO" />}
              <span>
                Firmanızın son {d.items.length} onaylı teslimatı · Enerji
                döneminden bağımsız
              </span>
            </div>
            <ImpactMetrics d={{ ...d, count: d.items.length }} />
            <Panel
              title={<SectionTitle icon="chart">Hesap dökümü</SectionTitle>}
            >
              <ul className="divide-y divide-line text-sm">
                {d.items.map((i) => (
                  <li key={i.agreementId} className="py-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <Link
                        href={`/app/operasyonlar/teklif/${i.agreement.offer.id}`}
                        className="text-base font-bold hover:text-primary"
                      >
                        {i.agreement.offer.listing.title}
                      </Link>
                      <OriginBadge origin={i.agreement.offer.listing.origin} />
                      <span className="ml-auto font-semibold text-teal-800">
                        {num(i.massKg)} kg,{' '}
                        {i.avoidedKgCo2e === null
                          ? 'katsayı yok'
                          : `${num(i.avoidedKgCo2e, 1)} kg CO₂e`}
                      </span>
                    </div>
                    <div
                      className="my-3 h-2 overflow-hidden rounded-full bg-slate-100"
                      title={
                        d.deliveredKg > 0
                          ? 'Kütle payı %' +
                            num((Number(i.massKg) * 100) / d.deliveredKg, 1)
                          : 'Kütle payı hesaplanamıyor'
                      }
                    >
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{
                          width:
                            (d.deliveredKg > 0
                              ? (Number(i.massKg) * 100) / d.deliveredKg
                              : 0) + '%',
                        }}
                      />
                    </div>
                    <p className="text-xs leading-5 text-muted">
                      {i.formula}
                      {i.factorSource &&
                        `. ${i.factorSource} (${i.factorVersion})`}
                    </p>
                    {i.economic && <Scenario {...i.economic} />}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        )
      }
    </Async>
  );
}
interface Report {
  valid: number;
  duplicates: number;
  new: number;
  errorCount: number;
  errors: string[];
  totalKwh: number;
  written: number;
}
function Import({ canImport }: { canImport: boolean }) {
  const [csv, setCsv] = useState('');
  const [minutes, setMinutes] = useState(60);
  const [source, setSource] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (run: () => void) => {
    run();
    setReport(null);
  };
  const run = async (dryRun: boolean) => {
    setBusy(true);
    setError('');
    try {
      setReport(
        await api<Report>('/energy/import', {
          body: { csv, minutes, source, dryRun },
        }),
      );
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  if (!canImport)
    return (
      <Panel>
        <Empty>Sayaç verisini yalnız firma yöneticisi aktarabilir.</Empty>
      </Panel>
    );
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Panel title={<SectionTitle icon="bolt">Sayaç ölçümleri</SectionTitle>}>
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Verileriniz yalnız firmanıza görünür ve yapay zekâ servislerine
            gönderilmez.
          </p>
          {error && <ErrorBox error={error} />}
          <Field label="CSV dosyası">
            <input
              type="file"
              accept=".csv,text/csv"
              className="block w-full min-w-0 cursor-pointer rounded-xl border border-dashed border-blue-300 bg-blue-50 p-4 text-sm file:mr-3 file:rounded-lg file:bg-white file:px-3 file:py-2 file:font-semibold file:text-primary"
              onChange={async (e) => {
                const t = await e.target.files?.[0]?.text();
                if (t !== undefined) change(() => setCsv(t));
              }}
            />
          </Field>
          <Field label="Veya veriyi girin">
            <textarea
              rows={6}
              value={csv}
              onChange={(e) => change(() => setCsv(e.target.value))}
              placeholder={'zaman,kwh\n2026-12-01T08:00+03:00,12.5'}
              className={`${inputClass} py-2 font-mono`}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Ölçüm aralığı">
              <select
                value={minutes}
                onChange={(e) =>
                  change(() => setMinutes(Number(e.target.value)))
                }
                className={inputClass}
              >
                {[15, 30, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} dakika
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Veri kaynağı">
              <input
                value={source}
                onChange={(e) => change(() => setSource(e.target.value))}
                placeholder="Ana sayaç"
                maxLength={200}
                className={inputClass}
              />
            </Field>
          </div>
          {report && (
            <div role="status" className="rounded-lg bg-canvas p-4 text-sm">
              <p className="font-semibold">
                {report.written > 0
                  ? `${report.written} ölçüm kaydedildi.`
                  : `${report.new} yeni ölçüm, ${num(report.totalKwh)} kWh.`}
              </p>
              <p>
                {report.duplicates} kayıt zaten var, {report.errorCount} satır
                hatalı.
              </p>
              {report.errors.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-red-800">
                  {report.errors.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={busy || !csv.trim() || !source.trim()}
              onClick={() => run(true)}
            >
              Kontrol et
            </Button>
            <Button
              disabled={
                busy ||
                !report ||
                report.errorCount > 0 ||
                report.new === 0 ||
                report.written > 0
              }
              onClick={() => run(false)}
            >
              Kaydet
            </Button>
          </div>
        </div>
      </Panel>
      <aside className="rounded-2xl bg-ink p-6 text-sm text-blue-100">
        <h2 className="text-base font-bold text-white">CSV biçimi</h2>
        <p className="mt-3 leading-6">
          İlk sütuna saat dilimiyle birlikte ölçüm zamanını, ikinci sütuna
          tüketimi kWh olarak girin.
        </p>
        <pre className="my-4 overflow-x-auto rounded-xl bg-white/10 p-4 text-xs leading-6 text-white">
          {
            'zaman,kwh\n2026-12-01T08:00+03:00,12.5\n2026-12-01T09:00+03:00,13.2'
          }
        </pre>
        <p className="leading-6">
          Ondalık ayırıcı olarak nokta kullanın. Kaydetmeden önce{' '}
          <b className="text-white">Kontrol et</b> ile hatalı ve yinelenen
          satırları inceleyin.
        </p>
      </aside>
    </div>
  );
}
