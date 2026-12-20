'use client';
import { SectionTitle } from '@/components/detail-ui';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, ApiError, message, useApi } from '@/lib/api';
import { TRADE, RESOURCE } from '@/lib/commerce';
import { LEGAL, toMinor } from '@/lib/format';
import type { Listing, Ref } from '@/lib/types';
import { Button, ErrorBox, Field, inputClass } from './ui';

export const UNITS = ['kg', 't', 'L', 'm3', 'adet', 'm', 'm2'];
export function MaterialPicker({
  value,
  onChange,
}: {
  value: Ref | null;
  onChange: (m: Ref | null) => void;
}) {
  const [text, setText] = useState('');
  const results = useApi<(Ref & { category: string })[]>(
    value || text.trim().length < 2
      ? null
      : `/materials?search=${encodeURIComponent(text.trim())}`,
  );
  if (value)
    return (
      <div className="flex min-h-10 items-center justify-between gap-2 rounded-lg border border-line px-3 text-sm">
        <span>{value.name}</span>
        <button
          type="button"
          className="min-h-9 font-medium text-primary"
          onClick={() => {
            onChange(null);
            setText('');
          }}
        >
          Değiştir
        </button>
      </div>
    );
  return (
    <div>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Malzeme ara"
        placeholder="En az 2 harf yazın"
        maxLength={100}
        className={inputClass}
      />
      {results.error && (
        <p className="mt-1 text-sm text-red-700">{results.error.message}</p>
      )}
      {results.data && (
        <ul className="mt-1 max-h-52 overflow-auto rounded-lg border border-line">
          {results.data.length === 0 && (
            <li className="p-3 text-sm text-muted">Sonuç yok</li>
          )}
          {results.data.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onChange(m)}
                className="block min-h-10 w-full px-3 py-2 text-left text-sm hover:bg-canvas"
              >
                {m.name} <span className="text-muted">{m.category}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
export interface Preset {
  kind?: 'SUPPLY' | 'NEED';
  material?: Ref;
  title?: string;
  quantity?: string;
  unit?: string;
}
export function ListingForm({
  listing,
  preset = {},
  canPublish,
  onSaved,
}: {
  listing?: Listing;
  preset?: Preset;
  canPublish: boolean;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [kind, setKind] = useState(listing?.kind ?? preset.kind ?? 'SUPPLY');
  const [tradeType, setTrade] = useState(listing?.tradeType ?? 'SALE');
  const [material, setMaterial] = useState<Ref | null>(
    listing?.material ?? preset.material ?? null,
  );
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const fields = error instanceof ApiError ? error.fields : {};
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const publish =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ===
      'publish';
    const get = (k: string) => String(f.get(k) ?? '').trim() || null;
    const price = get('price');
    const unitPriceMinor =
      tradeType !== 'SALE' ? 0 : price === null ? null : toMinor(price);
    if (!material) return setError(new Error('Malzeme seçin'));
    if (price !== null && unitPriceMinor === null)
      return setError(new Error('Fiyatı 95,50 biçiminde girin'));
    const body = {
      tradeType,
      resourceType: get('resourceType') || undefined,
      lot: get('lot'),
      certificate: get('certificate'),
      barterTerms: get('barterTerms'),
      materialId: material.id,
      title: get('title'),
      description: get('description'),
      form: get('form'),
      quantity: get('quantity'),
      unit: get('unit'),
      unitPriceMinor,
      currency: get('currency') || listing?.currency || 'TRY',
      availableFrom: get('availableFrom'),
      availableUntil: get('availableUntil'),
      ...(kind === 'SUPPLY'
        ? { grade: get('grade'), legalClass: get('legalClass') }
        : {
            acceptedGrades: (get('acceptedGrades') ?? '')
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean),
          }),
    };
    setBusy(true);
    setError(null);
    try {
      if (listing) {
        await api(`/listings/${listing.id}`, { method: 'PATCH', body });
        onSaved?.();
      } else
        router.push(
          `/app/pazar/${(await api<Listing>('/listings', { body: { ...body, kind, publish } })).id}`,
        );
    } catch (x) {
      setError(x);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {error !== null && <ErrorBox error={message(error)} />}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section className="min-w-0 space-y-4">
          <h2>
            <SectionTitle icon="layers">Kaynak bilgileri</SectionTitle>
          </h2>
          {!listing && (
            <fieldset className="flex gap-2">
              <legend className="mb-1 text-sm font-medium">İlan türü</legend>
              {(
                [
                  ['SUPPLY', 'Kaynak sunuyorum'],
                  ['NEED', 'Kaynak arıyorum'],
                ] as const
              ).map(([k, label]) => (
                <label
                  key={k}
                  className={`cursor-pointer flex min-h-14 flex-1 items-center gap-2 rounded-lg border px-3 text-sm ${kind === k ? 'border-primary bg-blue-50 font-semibold text-primary' : 'border-line'}`}
                >
                  <input
                    type="radio"
                    name="kind"
                    checked={kind === k}
                    onChange={() => setKind(k)}
                    className="accent-primary"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          <div className="text-sm">
            <span className="mb-1 block font-medium">Malzeme</span>
            <MaterialPicker value={material} onChange={setMaterial} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Kaynak türü">
              <select
                name="resourceType"
                required
                defaultValue={listing?.resourceType ?? ''}
                className={inputClass}
              >
                <option value="">Seçin</option>
                {Object.entries(RESOURCE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="İşlem">
              <select
                value={tradeType}
                onChange={(e) =>
                  setTrade(e.target.value as Listing['tradeType'])
                }
                className={inputClass}
              >
                {Object.entries(TRADE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Lot numarası">
              <input
                name="lot"
                defaultValue={listing?.lot ?? ''}
                maxLength={100}
                className={inputClass}
              />
            </Field>
            <Field label="Sertifika beyanı">
              <input
                name="certificate"
                defaultValue={listing?.certificate ?? ''}
                maxLength={200}
                className={inputClass}
              />
            </Field>
          </div>
          {tradeType === 'BARTER' && (
            <Field label="Takas karşılığı">
              <input
                name="barterTerms"
                required
                defaultValue={listing?.barterTerms ?? ''}
                maxLength={500}
                className={inputClass}
              />
            </Field>
          )}
          <Field label="Başlık" error={fields.title}>
            <input
              name="title"
              required
              maxLength={160}
              defaultValue={listing?.title ?? preset.title}
              className={inputClass}
            />
          </Field>
          <Field label="Açıklama">
            <textarea
              name="description"
              maxLength={2000}
              rows={4}
              placeholder="Kaynağın özelliklerini ve teslim koşullarını belirtin."
              defaultValue={listing?.description ?? ''}
              className={`${inputClass} py-2`}
            />
          </Field>
        </section>
        <section className="min-w-0 space-y-4 rounded-2xl bg-slate-50 p-4">
          <h2>
            <SectionTitle icon="chart">Miktar ve koşullar</SectionTitle>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Miktar" error={fields.quantity}>
              <input
                name="quantity"
                required
                inputMode="decimal"
                defaultValue={listing?.quantity ?? preset.quantity}
                className={inputClass}
              />
            </Field>
            <Field label="Birim">
              <select
                name="unit"
                defaultValue={listing?.unit ?? preset.unit ?? 'kg'}
                className={inputClass}
              >
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </Field>
          </div>
          {kind === 'SUPPLY' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Kalite / sınıf"
                hint="Boşsa eşleşmeler inceleme bekler"
              >
                <input
                  name="grade"
                  maxLength={60}
                  defaultValue={listing?.grade ?? ''}
                  className={inputClass}
                />
              </Field>
              <Field
                label="Yasal sınıf"
                hint="Belirsiz ve atık malzeme sevk edilemez"
              >
                <select
                  name="legalClass"
                  defaultValue={listing?.legalClass ?? 'UNKNOWN'}
                  className={inputClass}
                >
                  {Object.entries(LEGAL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          ) : (
            <Field label="Kabul edilen kaliteler" hint="Virgülle ayırın">
              <input
                name="acceptedGrades"
                defaultValue={listing?.acceptedGrades.join(', ')}
                className={inputClass}
              />
            </Field>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Başlangıç">
              <input
                name="availableFrom"
                type="date"
                defaultValue={listing?.availableFrom?.slice(0, 10)}
                className={inputClass}
              />
            </Field>
            <Field label="Bitiş" error={fields.availableUntil}>
              <input
                name="availableUntil"
                type="date"
                defaultValue={listing?.availableUntil?.slice(0, 10)}
                className={inputClass}
              />
            </Field>
          </div>
          {tradeType === 'SALE' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Birim fiyat" hint="İsteğe bağlı">
                <input
                  name="price"
                  inputMode="decimal"
                  defaultValue={
                    listing?.unitPriceMinor != null
                      ? (listing.unitPriceMinor / 100)
                          .toFixed(2)
                          .replace('.', ',')
                      : ''
                  }
                  className={inputClass}
                />
              </Field>
              <Field label="Para birimi">
                <select
                  name="currency"
                  defaultValue={listing?.currency ?? 'TRY'}
                  className={inputClass}
                >
                  <option>TRY</option>
                  <option>USD</option>
                  <option>EUR</option>
                </select>
              </Field>
            </div>
          )}
          <Field label="Fiziksel biçim">
            <input
              name="form"
              maxLength={100}
              defaultValue={listing?.form ?? ''}
              className={inputClass}
            />
          </Field>
        </section>
      </div>
      {!listing && !canPublish && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
          Firmanız onaylanana kadar ilanı taslak olarak kaydedebilirsiniz.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        {listing ? (
          <Button type="submit" disabled={busy}>
            Kaydet
          </Button>
        ) : (
          <>
            <Button
              type="submit"
              value="publish"
              disabled={busy || !canPublish}
            >
              Yayınla
            </Button>
            <Button
              type="submit"
              value="draft"
              variant="secondary"
              disabled={busy}
            >
              Taslak kaydet
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
