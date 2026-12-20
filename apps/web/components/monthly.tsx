'use client';
import { ActivityPreview } from '@/components/activity-preview';
import { SectionTitle } from '@/components/detail-ui';
import { useState, type FormEvent } from 'react';
import { api, message, useApi } from '@/lib/api';
import { num } from '@/lib/format';
import {
  Async,
  Badge,
  Button,
  Empty,
  ErrorBox,
  Field,
  inputClass,
  Panel,
} from './ui';

const metrics = {
  ELECTRICITY: ['Elektrik', 'kWh'],
  GAS: ['Doğal gaz', 'm3'],
  WATER: ['Su', 'm3'],
  RENEWABLE: ['Yenilenebilir üretim', 'kWh'],
  PRODUCTION: ['Üretim', 'kg'],
  WASTE: ['Atık', 'kg'],
  SCOPE1: ['Scope 1', 'kgCO2e'],
  SCOPE2: ['Scope 2', 'kgCO2e'],
  SCOPE3: ['Scope 3', 'kgCO2e'],
} as const;
const origins = {
  METER: 'Sayaç kaydı',
  DECLARED: 'Firma beyanı',
  ESTIMATE: 'Teknik tahmin',
  DEMO: 'Simülasyon',
};
type Kind = keyof typeof metrics;
type Origin = keyof typeof origins;
type Group = {
  origin: Origin;
  forecastAfter: string | null;
  forecastKwh: number | null;
  deviationPct: number | null;
  sectorMeanKwh: number | null;
  data: {
    period: string;
    electricityPerKg: number | null;
    carbonPerKg: number | null;
  }[];
  items: {
    id: string;
    period: string;
    kind: Kind;
    value: string;
    unit: string;
    source: string;
    method: string;
    factor: string | null;
    factorSource: string | null;
    factorVersion: string | null;
    benchmark: boolean;
    createdAt: string;
  }[];
};
const shown = (n: number | null) => (n === null ? '—' : num(n, 6));
function download(groups: Group[]) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ scope: 'company', groups }, null, 2)], {
      type: 'application/json',
    }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'aylik-surdurulebilirlik.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Overview({ g }: { g: Group }) {
  const [metric, setMetric] = useState(g.items[0]!.kind);
  const rows = g.items
    .filter((r) => r.kind === metric)
    .sort((a, b) => a.period.localeCompare(b.period));
  const latest = rows.at(-1);
  const max = Math.max(...rows.slice(-6).map((r) => Number(r.value)));
  const delta = g.deviationPct;
  return (
    <Panel
      title={<SectionTitle icon="chart">{origins[g.origin]}</SectionTitle>}
      action={<Badge>Firma geneli</Badge>}
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div>
          <select
            aria-label="Grafik göstergesi"
            className={inputClass}
            value={metric}
            onChange={(e) => setMetric(e.target.value as Kind)}
          >
            {[...new Set(g.items.map((r) => r.kind))].map((k) => (
              <option key={k} value={k}>
                {metrics[k][0]}
              </option>
            ))}
          </select>
          {latest && (
            <div className="mt-4 rounded-2xl bg-slate-50 p-4">
              <p className="text-xs text-muted">
                {latest.period} · {metrics[metric][0]}
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">
                {num(latest.value, 6)}{' '}
                <span className="text-sm font-medium text-muted">
                  {latest.unit}
                </span>
              </p>
              <div className="mt-5 flex h-40 items-stretch gap-1 border-b border-slate-200">
                {rows.slice(-6).map((r) => (
                  <div
                    key={r.id}
                    className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
                    title={r.period + ' · ' + num(r.value, 6) + ' ' + r.unit}
                  >
                    <span className="hidden text-xs font-bold tabular-nums sm:block">
                      {num(r.value, 2)}
                    </span>
                    <span
                      className={`w-3/5 max-w-12 rounded-t-md ${r === latest ? 'bg-primary' : 'bg-blue-300'}`}
                      style={{
                        height: (max ? (Number(r.value) / max) * 80 : 0) + '%',
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-1 text-center text-xs text-muted">
                {rows.slice(-6).map((r) => (
                  <span key={r.id} className="flex-1">
                    {new Date(r.period + '-01T12:00:00Z').toLocaleDateString(
                      'tr-TR',
                      { month: 'short' },
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
          <ul className="mt-3 max-h-52 divide-y divide-line overflow-auto text-sm">
            {rows.map((r) => (
              <li key={r.id}>
                <details>
                  <summary className="cursor-pointer py-2 tabular-nums">
                    <b>{r.period}</b> · {num(r.value, 6)} {r.unit}
                  </summary>
                  <p className="break-words py-2 text-muted">
                    {r.method} ·{' '}
                    {g.origin === 'DEMO' && r.source.toLocaleLowerCase('tr') === 'simbiyoz sentetik veri seti'
                      ? 'SİMBİO₂ sentetik veri seti'
                      : r.source} · {r.createdAt.slice(0, 10)}
                    {r.factor &&
                      ' · ' +
                        [r.factor, r.factorSource, r.factorVersion].join(' · ')}
                    {r.benchmark ? ' · Kıyasa açık' : ''}
                  </p>
                </details>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-4 self-start rounded-2xl border border-blue-100 bg-blue-50/50 p-5 text-sm leading-relaxed">
          <h3>
            <SectionTitle icon="bolt">Elektrik tüketimi</SectionTitle>
          </h3>
          {g.forecastKwh === null ? (
            <p>
              Aynı yöntemle üç ardışık ay girildiğinde sonraki ayın tahmini
              görünür.
            </p>
          ) : (
            <p>
              <span className="block text-xs text-muted">
                {g.forecastAfter} sonrası için aylık tahmin
              </span>
              <strong className="mb-3 block text-2xl text-primary">
                {num(g.forecastKwh)} kWh
              </strong>
              Son üç ayın ortalaması üretim veya hava koşullarına göre
              düzeltilmedi.
            </p>
          )}
          {delta !== null && (
            <p
              className={
                Math.abs(delta) >= 20
                  ? 'rounded-lg bg-amber-50 p-3 text-amber-950'
                  : ''
              }
            >
              Son ayın önceki üç aya göre farkı %{num(delta, 1)}.{' '}
              {delta >= 20
                ? 'Mesai dışı baz yükü ve boşta çalışan ekipmanı kontrol edin.'
                : delta <= -20
                  ? 'Sayaç kapsamı ve üretim düşüşünü kontrol edin.'
                  : ''}
            </p>
          )}
          <p className="text-muted">
            {g.sectorMeanKwh === null
              ? 'Sektör kıyası için aynı bölge, sektör, dönem ve kaynak türünden en az üç başka katılımcı gerekir.'
              : g.forecastAfter +
                ' sektör ortalaması ' +
                num(g.sectorMeanKwh) +
                ' kWh'}
          </p>
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold text-primary">
          Üretim başına yoğunluk
        </summary>
        <p className="my-2 text-muted">
          Elektrik ve Scope 1 + 2 toplamı aynı kaynak türündeki üretim kütlesine
          bölünür. Eksik girdi veya sıfır üretim varsa sonuç boş kalır.
        </p>
        <table className="w-full text-left tabular-nums [&_td]:py-2 [&_tr]:border-b [&_tr]:border-line">
          <thead>
            <tr>
              <th>Ay</th>
              <th>kWh/kg</th>
              <th>kg CO₂e/kg</th>
            </tr>
          </thead>
          <tbody>
            {g.data.map((d) => (
              <tr key={d.period}>
                <td>{d.period}</td>
                <td>{shown(d.electricityPerKg)}</td>
                <td>{shown(d.carbonPerKg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Panel>
  );
}
export function Monthly({ admin, demo }: { admin: boolean; demo: boolean }) {
  const report = useApi<Group[]>('/energy/monthly');
  const [kind, setKind] = useState<Kind>('ELECTRICITY');
  const [origin, setOrigin] = useState<Origin>(demo ? 'DEMO' : 'DECLARED');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const factor = kind.startsWith('SCOPE') && origin === 'ESTIMATE';
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = Object.fromEntries(
      [...new FormData(form)].filter(([, v]) => v !== ''),
    );
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await api('/energy/monthly', {
        body: {
          ...fields,
          kind,
          origin,
          unit: metrics[kind][1],
          benchmark: !!fields.benchmark,
        },
      });
      setNotice('Aylık kayıt eklendi.');
      report.reload();
      form.reset();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <Panel
        title={
          <SectionTitle icon="chart">Aylık sürdürülebilirlik</SectionTitle>
        }
        action={
          report.data?.length ? (
            <Button variant="secondary" onClick={() => download(report.data!)}>
              JSON indir
            </Button>
          ) : null
        }
      >
        <p className="text-sm text-muted">
          Tamamlanan aylara ait firma toplamlarını girin. Sayaç aktarımı ayrı
          tutulur. Her gösterge ve kaynak türü ayda bir kez kaydedilebilir.
          Firma girişleri bağımsız olarak doğrulanmadı.
        </p>
        <details className="mt-4 rounded-xl bg-slate-50 p-4">
          <summary className="cursor-pointer font-semibold text-primary">
            Aylık kayıt ekle
          </summary>
          <form
            onSubmit={submit}
            className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <Field label="Gösterge">
              <select
                value={kind}
                className={inputClass}
                onChange={(e) => {
                  setKind(e.target.value as Kind);
                  if (e.target.value.startsWith('SCOPE') && origin === 'METER')
                    setOrigin('DECLARED');
                }}
              >
                {Object.entries(metrics).map(([key, [name]]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Ay">
              <input
                className={inputClass}
                name="period"
                required
                type="month"
              />
            </Field>
            <Field label={'Toplam (' + metrics[kind][1] + ')'}>
              <input
                name="value"
                className={inputClass}
                type="number"
                min="0"
                step="0.000001"
                required
              />
            </Field>
            <Field label="Kaynak türü">
              <select
                className={inputClass}
                value={origin}
                onChange={(e) => setOrigin(e.target.value as Origin)}
              >
                {Object.entries(origins)
                  .filter(
                    ([k]) =>
                      (!demo || k === 'DEMO') &&
                      !(k === 'METER' && kind.startsWith('SCOPE')),
                  )
                  .map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Belge veya kaynak">
              <input
                className={inputClass}
                name="source"
                maxLength={300}
                required
              />
            </Field>
            <Field label="Hesap yöntemi ve kapsam">
              <input
                className={inputClass}
                name="method"
                maxLength={250}
                required
              />
            </Field>
            {(kind.startsWith('SCOPE') || kind === 'GAS') &&
              [
                ['factor', 'Faktör ve birim'],
                ['factorSource', 'Faktör kaynağı'],
                ['factorVersion', 'Sürüm, ülke ve yıl'],
              ].map(([key, label]) => (
                <Field key={key} label={label!}>
                  <input className={inputClass} name={key} required={factor} />
                </Field>
              ))}
            {admin &&
              kind === 'ELECTRICITY' &&
              ['METER', 'DECLARED'].includes(origin) && (
                <label className="text-sm">
                  <input type="checkbox" name="benchmark" /> Bu ayın elektrik
                  tüketimi anonim sektör ortalamasına katılsın.
                </label>
              )}
            <Button type="submit" disabled={busy}>
              Aylık toplamı kaydet
            </Button>
          </form>
          {error && <ErrorBox error={error} />}
          <p role="status">{notice}</p>
        </details>
      </Panel>
      <Async state={report}>
        {(groups) =>
          groups.length ? (
            <>
              {groups.map((g) => (
                <Overview key={g.origin} g={g} />
              ))}
            </>
          ) : (
            <><Empty>Aylık kayıt yok.</Empty><ActivityPreview section="monthly" /></>
          )
        }
      </Async>
    </div>
  );
}
