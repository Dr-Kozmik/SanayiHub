import Link from 'next/link';
import { Badge } from './ui';

const examples = {
  offers: [
    ['Alüminyum profil', '320 kg · ₺118/kg', 'Teklif bekliyor'],
    ['Paletli metal profil', '240 kg · ₺118/kg', 'Kabul edildi'],
    ['Alüminyum profil', '410 kg · ₺118/kg', 'Teslim edildi'],
  ],
  shipping: [
    ['Kapalı kasa', '240 kg · Paletli profil', 'Planlandı'],
    ['Ortak sefer', '110 kg · Paletli profil', 'Araç seçimi'],
    ['Kapalı kasa', '410 kg · Paletli profil', 'Teslim edildi'],
  ],
  groups: [
    ['1. yük · Metal profil', '110 kg · Forkliftli yükleme', 'Paletli'],
    ['2. yük · Metal profil', '120 kg · Forkliftli yükleme', 'Paletli'],
    ['Birleşik yük', '230 kg · Tek araç', '2 sevkiyat'],
  ],
  monthly: [
    ['Elektrik tüketimi', '18.100 kWh', 'Kasım'],
    ['Yenilenebilir enerji', '2.090 kWh', 'Kasım'],
    ['Su tüketimi', '480 m³', 'Kasım'],
  ],
  messages: [
    [
      'Profil tedariği',
      '320 kg profil için teslim gününü netleştirebilir miyiz?',
      'Teklif',
    ],
    ['Palet sevkiyatı', 'Yükleme rampası saat 14.00’te uygun.', 'Lojistik'],
  ],
  notifications: [
    ['Ortak kapasite', 'CNC tezgâhı için üç saatlik talep', 'Makine'],
    ['Kaynak pazarı', 'Alüminyum levha için iki uyumlu talep', 'Eşleşme'],
  ],
  matches: [
    ['Alüminyum levha', '6061-T6 · 500 kg', 'CNC işleme'],
    ['Ahşap palet', '80 × 120 cm · 140 adet', 'Ambalaj'],
    ['PE granül', 'Doğal renk · 350 kg', 'Plastik'],
  ],
  energy: [
    ['Talaşlı imalat', '8.640 kWh', '1. hat'],
    ['Döküm', '12.480 kWh', '2. hat'],
    ['Montaj', '3.720 kWh', '3. hat'],
  ],
} as const;
export function ActivityPreview({
  section,
}: {
  section: keyof typeof examples;
}) {
  if (process.env.NODE_ENV !== 'development') return null;
  return (
    <aside className="rounded-xl border border-line bg-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <strong>Simülasyon · Önizleme</strong>
        {section !== 'energy' && section !== 'monthly' && (
          <Link
            className="font-semibold text-primary hover:underline"
            href="/app/pazar"
          >
            Pazarı incele →
          </Link>
        )}
      </div>
      <ul className="mt-3 divide-y divide-line rounded-lg bg-white px-3">
        {examples[section].map(([title, body, status]) => (
          <li
            key={title + body}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
          >
            <div>
              <strong>{title}</strong>
              <p className="text-muted">{body}</p>
            </div>
            <Badge tone="green">{status}</Badge>
          </li>
        ))}
      </ul>
    </aside>
  );
}
