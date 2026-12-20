'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { api, message, useApi } from '@/lib/api';
import { dateTime, money, toMinor } from '@/lib/format';
import type { Origin, Ref } from '@/lib/types';
import {
  Async,
  Badge,
  Button,
  Dialog,
  Empty,
  ErrorBox,
  Field,
  inputClass,
  OriginBadge,
  Panel,
} from './ui';

interface Reservation {
  id: string;
  startAt: string;
  endAt: string;
  status: 'REQUESTED' | 'APPROVED';
  note: string | null;
  company: Ref | null;
  isOwn: boolean;
}
interface Capacity {
  id: string;
  kind: string;
  title: string;
  description: string | null;
  hourlyPriceMinor: number | null;
  currency: string;
  opensAt: string;
  closesAt: string;
  origin: Origin;
  company: Ref;
  isOwn: boolean;
  localMachine?: boolean;
  reservations: Reservation[];
}
const KINDS = {
  CNC: 'CNC',
  LASER: 'Lazer kesim',
  PAINT: 'Boya',
  TEST: 'Test ve ölçüm',
  CRANE: 'Vinç',
  STORAGE: 'Depolama',
  OTHER: 'Diğer',
};
import { useSession } from './session';
import { MachineArt } from './machine-art';
import { Icon } from './icons';
import { hour, instant, localTime, freeSlot } from '@/lib/capacity';

type Draft = {
  title: string;
  kind: string;
  price: string;
  description: string;
  opensAt: string;
  closesAt: string;
};
function readDraft(key: string): Draft | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    return value &&
      ['title', 'kind', 'price', 'description', 'opensAt', 'closesAt'].every(
        (k) => typeof value[k] === 'string',
      )
      ? value
      : null;
  } catch {
    return null;
  }
}

export function CapacityBoard() {
  const { me, zone, setZone } = useSession();
  const { companyId, company } = me;
  const active = company?.status === 'ACTIVE';
  const canReserve = (c: Capacity) =>
    active || (company?.status === 'PENDING' && c.localMachine);
  const canEdit = me.isCompanyAdmin && active;
  const key = 'capacity-draft:' + me.userId + ':' + companyId;
  const [draft, setDraft] = useState(() => readDraft(key));
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [scope, setScope] = useState('Tümü');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [notice, setNotice] = useState('');
  const [begin, setBegin] = useState('');
  const [duration, setDuration] = useState('1');
  const list = useApi<Capacity[]>('/capacity?zoneId=' + zone.id);
  const [dialog, setDialog] = useState<Capacity | 'new' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reset = () => {
    setScope('Tümü');
    setKind('');
    setQuery('');
  };
  const run = async (path: string, body?: unknown, method = 'POST') => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api(path, { method, body });
      if (path === '/capacity') {
        try {
          localStorage.removeItem(key);
        } catch {}
        setDraft(null);
        reset();
        setScope('İlanlarım');
        if (company && company.zoneId !== zone.id) setZone(company.zoneId);
      }
      if (path.endsWith('/reservations')) {
        reset();
        setScope('Taleplerim');
      }
      setNotice(
        path === '/capacity'
          ? 'İlanınız yayında.'
          : path.endsWith('/reservations')
            ? 'Saat talebiniz kaydedildi. Firma onayı bekleniyor.'
            : method === 'PATCH'
              ? 'İlan yayından kaldırıldı.'
              : 'Rezervasyon güncellendi.',
      );
      setDialog(null);
      list.reload();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  const open = (d: Capacity | 'new') => {
    setError('');
    setNotice('');
    const time = Date.now();
    setNow(time);
    if (d !== 'new') {
      const slot =
        freeSlot(d, Math.ceil((time + 5 * 60000) / (hour / 4)) * (hour / 4)) ??
        freeSlot(d, time);
      if (slot === null) {
        list.reload();
        return setError('Uygun saat kalmadı.');
      }
      setBegin(localTime(slot));
      setDuration('1');
    }
    setDialog(d);
  };
  const create = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Draft;
    const title = data.title.trim(),
      description = data.description.trim(),
      raw = data.price.trim();
    const price = raw ? toMinor(raw) : null;
    if (!title) return setError('Makine adı girin.');
    if (raw && price === null)
      return setError('Fiyatı 950,50 biçiminde girin.');
    const start = instant(data.opensAt),
      end = instant(data.closesAt);
    if (!(end >= Math.max(Date.now(), start) + hour))
      return setError('En az bir saatlik kullanılabilir bir aralık seçin.');
    if (!canEdit) {
      try {
        localStorage.setItem(key, JSON.stringify(data));
        setDraft(data);
        setDialog(null);
        setNotice(
          'Taslak bu tarayıcıda kaydedildi. Firma onayından sonra yayımlayabilirsiniz.',
        );
      } catch {
        setError('Tarayıcı taslağı kaydedemedi.');
      }
      return;
    }
    void run('/capacity', {
      kind: data.kind,
      title,
      hourlyPriceMinor: price,
      opensAt: new Date(start).toISOString(),
      closesAt: new Date(end).toISOString(),
      ...(description && { description }),
    });
  };
  const start = instant(begin),
    hours = Number(duration);
  const valid =
    dialog &&
    dialog !== 'new' &&
    start >= now &&
    Number.isInteger(hours) &&
    hours >= 1 &&
    hours <= 720 &&
    freeSlot(dialog, start, hours) === start;
  const reserve = (e: FormEvent<HTMLFormElement>, id: string) => {
    e.preventDefault();
    if (!valid || start < Date.now()) return setError('Başka bir saat seçin.');
    const note = String(new FormData(e.currentTarget).get('note')).trim();
    void run('/capacity/' + id + '/reservations', {
      startAt: new Date(start).toISOString(),
      hours,
      ...(note && { note }),
    });
  };
  const decide = (id: string, action: string) =>
    run('/capacity/reservations/' + id + '/decision', { action });
  const nextHour = Math.ceil(now / hour) * hour;
  return (
    <>
      <section
        className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#123e38] p-6 text-white"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 80% 120%, #197e72, transparent 65%)',
        }}
      >
        <div>
          <h2 className="text-xl font-bold tracking-tight">
            Makine ve ekipman paylaşımı
          </h2>
          <p className="mt-1 text-sm text-emerald-50">
            Boş saatlerinizi paylaşın veya üretiminiz için kapasite ayırın.
          </p>
        </div>
        {me.isCompanyAdmin && company && company.status !== 'HIDDEN' && (
          <Button
            variant="secondary"
            className="text-ink"
            onClick={() => open('new')}
          >
            <Icon name="plus" />
            {draft ? 'Taslağı düzenle' : 'Makine ilanı ekle'}
          </Button>
        )}
      </section>
      {draft && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-4 text-sm">
          <Badge tone="amber">Taslak</Badge>
          <strong className="mr-auto break-all">{draft.title}</strong>
          <Button onClick={() => open('new')}>
            {canEdit ? 'İncele ve yayımla' : 'Düzenle'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (confirm('Taslak silinsin mi?')) {
                localStorage.removeItem(key);
                setDraft(null);
                setNotice('');
              }
            }}
          >
            Sil
          </Button>
        </div>
      )}
      {notice && (
        <p role="status" className="mb-4 text-sm font-semibold text-primary">
          {notice}
        </p>
      )}
      {!active && !list.data?.some(canReserve) && (
        <p className="mb-4 text-sm text-muted">
          İlan yayımlamak ve saat ayırmak için aktif firma üyeliği gerekir.
        </p>
      )}
      {error && !dialog && <ErrorBox error={error} />}
      <Async state={list}>
        {(rows) => {
          const match = (c: Capacity, s: string) =>
            s === 'İlanlarım'
              ? c.isOwn
              : s === 'Taleplerim'
                ? c.reservations.some((r) => r.isOwn)
                : true;
          const filtered = rows.filter(
            (c) =>
              match(c, scope) &&
              (!kind || c.kind === kind) &&
              [c.title, c.company.name, c.description]
                .join(' ')
                .toLocaleLowerCase('tr')
                .includes(query.trim().toLocaleLowerCase('tr')),
          );
          return (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                {companyId && (
                  <div className="mr-auto flex gap-1 rounded-xl border border-line bg-white p-1">
                    {['Tümü', 'İlanlarım', 'Taleplerim'].map((s) => (
                      <button
                        key={s}
                        aria-pressed={scope === s}
                        onClick={() => setScope(s)}
                        className={
                          'rounded-lg px-2 py-2 text-xs font-semibold sm:px-3 sm:text-sm ' +
                          (s === scope
                            ? 'bg-primary text-white'
                            : 'hover:bg-canvas')
                        }
                      >
                        {s} · {rows.filter((c) => match(c, s)).length}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex min-w-0 flex-1 gap-2 sm:max-w-md">
                  <input
                    type="search"
                    aria-label="Makine veya firma ara"
                    placeholder="Makine veya firma ara"
                    className={inputClass + ' min-w-0'}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <select
                    aria-label="Kapasite türü"
                    className={inputClass + ' max-w-36'}
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                  >
                    <option value="">Tüm türler</option>
                    {Object.entries(KINDS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {!filtered.length ? (
                <Panel>
                  <Empty>
                    {scope === 'İlanlarım'
                      ? 'Bu bölgede yayında olan ilanınız yok.'
                      : scope === 'Taleplerim'
                        ? 'Henüz saat talebiniz yok.'
                        : 'Bu seçimde uygun ilan bulunamadı.'}
                  </Empty>
                  <Button variant="secondary" onClick={reset}>
                    Tüm ilanları göster
                  </Button>
                </Panel>
              ) : (
                <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                  {filtered.map((c) => {
                    const slot = freeSlot(c, now);
                    return (
                      <li
                        key={c.id}
                        className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white text-sm shadow-sm transition-shadow hover:shadow-md"
                      >
                        <div className="relative h-36 bg-gradient-to-tr from-[#e2eeeb] to-[#f6f9fa]">
                          <MachineArt kind={c.kind} />
                          <span className="absolute top-3 left-3 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-semibold shadow-sm">
                            {KINDS[c.kind as keyof typeof KINDS] ?? c.kind}
                          </span>
                          <span className="absolute top-3 right-3">
                            {c.isOwn ? (
                              <Badge tone="green">İlanınız</Badge>
                            ) : (
                              <OriginBadge origin={c.origin} />
                            )}
                          </span>
                        </div>
                        <div className="flex flex-1 flex-col p-5 [overflow-wrap:anywhere]">
                          <h3 className="text-lg font-bold tracking-tight">
                            {c.title}
                          </h3>
                          <p className="mt-0.5 font-medium text-primary">
                            {c.company.name}
                          </p>
                          {c.description && (
                            <p className="my-3 whitespace-pre-line leading-relaxed text-muted">
                              {c.description}
                            </p>
                          )}
                          <div className="mt-auto rounded-xl bg-canvas p-3 text-xs">
                            <p className="flex items-center gap-2 font-semibold">
                              <span
                                className={
                                  'size-2 rounded-full ' +
                                  (slot ? 'bg-emerald-500' : 'bg-amber-500')
                                }
                              />
                              {slot
                                ? 'İlk uygun saat · ' +
                                  dateTime(new Date(slot).toISOString())
                                : 'Uygun saat kalmadı'}
                            </p>
                            <p className="mt-1.5 text-muted">
                              {dateTime(c.opensAt)} – {dateTime(c.closesAt)}
                            </p>
                          </div>
                          {c.reservations.length > 0 && (
                            <ul className="mt-3 divide-y divide-line border-t border-line">
                              {c.reservations.map((r) => (
                                <li
                                  key={r.id}
                                  className="flex flex-wrap items-center gap-2 py-2"
                                >
                                  <span className="mr-auto">
                                    {dateTime(r.startAt)} – {dateTime(r.endAt)}
                                    <span className="block text-muted">
                                      {r.company
                                        ? r.company.id === companyId
                                          ? 'Talebiniz'
                                          : r.company.name
                                        : 'Dolu'}
                                      {r.note && `: ${r.note}`}
                                    </span>
                                  </span>
                                  <Badge
                                    tone={
                                      r.status === 'APPROVED'
                                        ? 'green'
                                        : 'amber'
                                    }
                                  >
                                    {r.status === 'APPROVED'
                                      ? 'Onaylandı'
                                      : 'Onay bekliyor'}
                                  </Badge>
                                  {canEdit &&
                                    c.isOwn &&
                                    r.status === 'REQUESTED' && (
                                      <>
                                        <Button
                                          disabled={busy}
                                          onClick={() =>
                                            decide(r.id, 'approve')
                                          }
                                        >
                                          Onayla
                                        </Button>
                                        <Button
                                          variant="danger"
                                          disabled={busy}
                                          onClick={() => decide(r.id, 'reject')}
                                        >
                                          Reddet
                                        </Button>
                                      </>
                                    )}
                                  {me.isCompanyAdmin && r.isOwn && (
                                    <Button
                                      variant="danger"
                                      disabled={busy}
                                      onClick={() => decide(r.id, 'cancel')}
                                    >
                                      Vazgeç
                                    </Button>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-lg font-bold">
                              {c.hourlyPriceMinor === null ? (
                                'Görüşülür'
                              ) : (
                                <>
                                  {money(c.hourlyPriceMinor, c.currency)}{' '}
                                  <span className="text-xs font-normal text-muted">
                                    / saat
                                  </span>
                                </>
                              )}
                            </p>
                            {c.isOwn ? (
                              canEdit && (
                                <Button
                                  variant="secondary"
                                  disabled={busy}
                                  onClick={() => {
                                    if (
                                      confirm(
                                        c.title + ' yayından kaldırılsın mı?',
                                      )
                                    )
                                      void run(
                                        '/capacity/' + c.id + '/close',
                                        undefined,
                                        'PATCH',
                                      );
                                  }}
                                >
                                  Paylaşımı kapat
                                </Button>
                              )
                            ) : (
                              <Button
                                disabled={busy || !canReserve(c) || !slot}
                                onClick={() => open(c)}
                              >
                                {!slot
                                  ? 'Dolu'
                                  : !canReserve(c)
                                    ? 'Aktif üyelik gerekli'
                                    : 'Saat ayır'}
                              </Button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          );
        }}
      </Async>
      {dialog === 'new' && (
        <Dialog title="Makine ilanı ekle" onClose={() => setDialog(null)}>
          <form onSubmit={create} className="space-y-4">
            {error && <ErrorBox error={error} />}
            <p className="text-sm text-muted">
              {company?.name} · Türkiye saati
            </p>
            {!canEdit && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm">
                Firma onayı bekleniyor. Taslağınız yalnızca bu tarayıcıda
                saklanır.
              </p>
            )}
            <Field label="Tür">
              <select
                name="kind"
                defaultValue={draft?.kind}
                className={inputClass}
              >
                {Object.entries(KINDS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Makine adı">
              <input
                name="title"
                defaultValue={draft?.title}
                placeholder="Örn. 5 eksen CNC işleme merkezi"
                required
                maxLength={160}
                className={inputClass}
              />
            </Field>
            <Field label="Saatlik ücret (TRY)" hint="İsteğe bağlı">
              <input
                name="price"
                defaultValue={draft?.price}
                placeholder="Görüşülür"
                inputMode="decimal"
                className={inputClass}
              />
            </Field>
            <Field label="Açılış">
              <input
                name="opensAt"
                defaultValue={draft?.opensAt ?? localTime(nextHour)}
                type="datetime-local"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Kapanış">
              <input
                name="closesAt"
                defaultValue={
                  draft?.closesAt ?? localTime(nextHour + 7 * 24 * hour)
                }
                type="datetime-local"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Açıklama">
              <textarea
                name="description"
                defaultValue={draft?.description}
                placeholder="Ölçüler, teknik özellikler ve kullanım koşulları"
                rows={2}
                maxLength={1000}
                className={`${inputClass} py-2`}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              {canEdit ? 'İlanı yayımla' : 'Taslağı kaydet'}
            </Button>
          </form>
        </Dialog>
      )}
      {dialog && dialog !== 'new' && (
        <Dialog title={dialog.title} onClose={() => setDialog(null)}>
          <form onSubmit={(e) => reserve(e, dialog.id)} className="space-y-4">
            {error && <ErrorBox error={error} />}
            <p className="text-sm text-muted">
              {dateTime(dialog.opensAt)} – {dateTime(dialog.closesAt)} · Türkiye
              saati
            </p>
            <Field label="Başlangıç">
              <input
                name="startAt"
                value={begin}
                onChange={(e) => setBegin(e.target.value)}
                type="datetime-local"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Süre (saat)">
              <input
                name="hours"
                type="number"
                min={1}
                max={720}
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Not">
              <textarea
                name="note"
                rows={2}
                maxLength={500}
                className={`${inputClass} py-2`}
              />
            </Field>
            {valid ? (
              <div className="rounded-xl bg-canvas p-4 text-sm">
                <p>
                  Bitiş ·{' '}
                  {dateTime(new Date(start + hours * hour).toISOString())}
                </p>
                <strong>
                  Toplam ·{' '}
                  {dialog.hourlyPriceMinor === null
                    ? 'Görüşülür'
                    : money(dialog.hourlyPriceMinor * hours, dialog.currency)}
                </strong>
              </div>
            ) : (
              <p role="alert" className="text-sm text-red-700">
                Bu aralık uygun değil. Başlangıç veya süreyi değiştirin.
              </p>
            )}
            <p className="text-sm text-muted">
              Talep, kapasite sahibinin onayıyla kesinleşir.
            </p>
            <Button type="submit" disabled={busy || !valid}>
              Talep gönder
            </Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
