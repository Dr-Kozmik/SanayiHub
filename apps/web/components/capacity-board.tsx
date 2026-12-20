'use client';
import { SectionTitle } from '@/components/detail-ui';
import { useState, type FormEvent } from 'react';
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
const at = (f: FormData, k: string) => `${f.get(k)}:00+03:00`;

export function CapacityBoard({
  zoneId,
  companyId,
  canEdit,
}: {
  zoneId: string;
  companyId: string;
  canEdit: boolean;
}) {
  const list = useApi<Capacity[]>(`/capacity?zoneId=${zoneId}`);
  const [dialog, setDialog] = useState<Capacity | 'new' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (path: string, body?: unknown, method?: string) => {
    setBusy(true);
    setError('');
    try {
      await api(path, { method: method ?? 'POST', body });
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
    setDialog(d);
  };
  const create = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const raw = String(f.get('price')).trim();
    const price = raw ? toMinor(raw) : null;
    if (raw && price === null) return setError('Fiyatı 95,50 biçiminde girin');
    const description = String(f.get('description')).trim();
    void run('/capacity', {
      kind: f.get('kind'),
      title: f.get('title'),
      hourlyPriceMinor: price,
      opensAt: at(f, 'opensAt'),
      closesAt: at(f, 'closesAt'),
      ...(description && { description }),
    });
  };
  const reserve = (e: FormEvent<HTMLFormElement>, id: string) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const note = String(f.get('note')).trim();
    void run(`/capacity/${id}/reservations`, {
      startAt: at(f, 'startAt'),
      hours: Number(f.get('hours')),
      ...(note && { note }),
    });
  };
  const decide = (id: string, action: string) =>
    run(`/capacity/reservations/${id}/decision`, { action });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2>
          <SectionTitle icon="layers">Paylaşılan kapasiteler</SectionTitle>
        </h2>
        {canEdit && (
          <>
            <Button onClick={() => open('new')}>Kapasite paylaş</Button>
          </>
        )}
      </div>
      {error && !dialog && (
        <div className="mb-4">
          <ErrorBox error={error} />
        </div>
      )}
      <Async state={list}>
        {(rows) =>
          rows.length === 0 ? (
            <Panel>
              <Empty>Bu bölgede paylaşıma açık kapasite yok.</Empty>
            </Panel>
          ) : (
            <ul className="grid items-start gap-5 xl:grid-cols-2">
              {rows.map((c) => (
                <li
                  key={c.id}
                  className="rounded-2xl border border-line bg-white p-5 text-sm shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold">{c.title}</p>
                      <p className="text-muted">
                        {c.company.name},{' '}
                        {KINDS[c.kind as keyof typeof KINDS] ?? c.kind}
                      </p>
                    </div>
                    <OriginBadge origin={c.origin} />
                  </div>
                  <p className="mt-4 rounded-t-xl bg-slate-50 px-4 pt-3 text-lg font-bold text-primary">
                    {c.hourlyPriceMinor === null
                      ? 'Fiyat belirtilmedi'
                      : `${money(c.hourlyPriceMinor, c.currency)} / saat`}
                  </p>
                  <p className="rounded-b-xl bg-slate-50 px-4 pb-3 text-muted">
                    {dateTime(c.opensAt)} – {dateTime(c.closesAt)}
                  </p>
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
                            tone={r.status === 'APPROVED' ? 'green' : 'amber'}
                          >
                            {r.status === 'APPROVED'
                              ? 'Onaylandı'
                              : 'Onay bekliyor'}
                          </Badge>
                          {canEdit && c.isOwn && r.status === 'REQUESTED' && (
                            <>
                              <Button
                                disabled={busy}
                                onClick={() => decide(r.id, 'approve')}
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
                          {canEdit && r.isOwn && (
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
                  {canEdit && (
                    <div className="mt-3">
                      {c.isOwn ? (
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            run(`/capacity/${c.id}/close`, undefined, 'PATCH')
                          }
                        >
                          Paylaşımı kapat
                        </Button>
                      ) : (
                        <Button onClick={() => open(c)}>Saat ayır</Button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Async>
      {dialog === 'new' && (
        <Dialog title="Kapasite paylaş" onClose={() => setDialog(null)}>
          <form onSubmit={create} className="space-y-4">
            {error && <ErrorBox error={error} />}
            <Field label="Tür">
              <select name="kind" className={inputClass}>
                {Object.entries(KINDS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Başlık">
              <input
                name="title"
                required
                maxLength={160}
                className={inputClass}
              />
            </Field>
            <Field label="Saatlik ücret (TRY)" hint="İsteğe bağlı">
              <input name="price" inputMode="decimal" className={inputClass} />
            </Field>
            <Field label="Açılış">
              <input
                name="opensAt"
                type="datetime-local"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Kapanış">
              <input
                name="closesAt"
                type="datetime-local"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Açıklama">
              <textarea
                name="description"
                rows={2}
                maxLength={1000}
                className={`${inputClass} py-2`}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              Paylaş
            </Button>
          </form>
        </Dialog>
      )}
      {dialog && dialog !== 'new' && (
        <Dialog title={dialog.title} onClose={() => setDialog(null)}>
          <form onSubmit={(e) => reserve(e, dialog.id)} className="space-y-4">
            {error && <ErrorBox error={error} />}
            <Field label="Başlangıç">
              <input
                name="startAt"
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
                defaultValue={1}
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
            <p className="text-sm text-muted">
              Talep, kapasite sahibinin onayıyla kesinleşir.
            </p>
            <Button type="submit" disabled={busy}>
              Talep gönder
            </Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
