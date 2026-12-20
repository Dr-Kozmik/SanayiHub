'use client';
import { useState } from 'react';
import { VEHICLE } from '@/lib/commerce';
import { Field, inputClass } from './ui';
export function shippingOptions(f: FormData) {
  const value = (k: string) => String(f.get(k) ?? '').trim() || undefined;
  return {
    vehicleMode: value('vehicleMode'),
    vehicleLabel: value('vehicleLabel'),
    capacityKg: value('capacityKg') ? Number(value('capacityKg')) : undefined,
    cargoClass: value('cargoClass'),
    volumeM3: value('volumeM3')?.replace(',', '.'),
    forklift: value('forklift') ? value('forklift') === 'yes' : undefined,
    requirements: value('requirements'),
    permitNote: value('permitNote'),
  };
}
export function ShippingOptions() {
  const [mode, setMode] = useState('SHARED');
  return (
    <fieldset className="grid min-w-0 gap-3 rounded-xl border border-line bg-slate-50 p-4 sm:grid-cols-2">
      <legend className="rounded-lg bg-ink px-3 py-1.5 text-sm font-semibold text-white">
        Araç ve yük bilgileri
      </legend>
      <Field label="Taşıma biçimi">
        <select
          className={inputClass}
          name="vehicleMode"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          {Object.entries(VEHICLE).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </Field>
      {mode !== 'SHARED' && (
        <>
          <Field label="Araç veya taşıyıcı">
            <input
              required
              name="vehicleLabel"
              maxLength={120}
              className={inputClass}
            />
          </Field>
          <Field label="Kapasite (kg)">
            <input
              type="number"
              min="1"
              max="2000000000"
              required
              name="capacityKg"
              className={inputClass}
            />
          </Field>
        </>
      )}
      <Field label="Yük sınıfı">
        <input name="cargoClass" maxLength={80} className={inputClass} />
      </Field>
      <Field label="Hacim (m³)">
        <input name="volumeM3" inputMode="decimal" className={inputClass} />
      </Field>
      <Field label="Forklift">
        <select name="forklift" className={inputClass}>
          <option value="">Bilinmiyor</option>
          <option value="yes">Gerekli</option>
          <option value="no">Gereksiz</option>
        </select>
      </Field>
      <Field label="Araç koşulları">
        <input name="requirements" maxLength={300} className={inputClass} />
      </Field>
      <Field label="Lisans ve izin beyanı">
        <input name="permitNote" maxLength={300} className={inputClass} />
      </Field>
      <p className="text-xs text-muted sm:col-span-2">
        Yük sınıfı ortak sefer önerileri için gereklidir. Gerçek taşıma
        başlatılmaz. Örnek firmalar dışında yalnızca planlama ve iptal
        mümkündür.
      </p>
    </fieldset>
  );
}
