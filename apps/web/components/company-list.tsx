'use client';
import { useDeferredValue, useMemo, useState } from 'react';
import type { LocationStatus, MapCompany } from '@/lib/types';
import { inputClass } from './ui';

const FILTERS: [string, string, LocationStatus[]][] = [['missing', 'Konumu doğrulanmamış', ['unknown', 'address_only', 'address_point_candidate']], ['address', 'Yalnız adresi bilinen', ['address_only', 'address_point_candidate']], ['mapped', 'Binası bilinen', ['mapped_footprint']], ['all', 'Tümü', ['unknown', 'address_only', 'address_point_candidate', 'mapped_footprint']]];
const fold = (s: string) => s.toLocaleLowerCase('tr');

/** Haritada yeri olmayan firmalar da buradan bulunur, seçilir ve profili açılır. */
export function CompanyList({ companies, selected, onSelect }: { companies: MapCompany[]; selected: string | null; onSelect: (id: string) => void }) {
  const [text, setText] = useState('');
  const [sector, setSector] = useState('');
  const [filter, setFilter] = useState('missing');
  const sectors = useMemo(() => [...new Set(companies.flatMap((c) => (c.sector ?? '').split(',').map((s) => s.trim()).filter(Boolean)))].sort((a, b) => a.localeCompare(b, 'tr')), [companies]);
  const allowed = FILTERS.find(([k]) => k === filter)![2];
  const query=useDeferredValue(fold(text.trim()));
  const list = useMemo(()=>companies.filter((c) => allowed.includes(c.location) && (!sector || (c.sector ?? '').includes(sector)) && fold(c.name).includes(query)),[allowed,companies,sector,query]);
  return (
    <section aria-label="Firma listesi">
      <div className="space-y-2">
        <input aria-label="Firma ara" placeholder="Firma ara" value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Konum durumu" value={filter} onChange={(e) => setFilter(e.target.value)} className={inputClass}>{FILTERS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
          <select aria-label="Sektör" value={sector} onChange={(e) => setSector(e.target.value)} className={inputClass}><option value="">Tüm sektörler</option>{sectors.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
      </div>
      <p role="status" className="my-2 text-sm text-muted">{list.length} firma</p>
      <ul className="max-h-80 divide-y divide-line overflow-y-auto xl:max-h-[calc(100dvh-23rem)]">
        {list.map((c) => <li key={c.id} className="[contain-intrinsic-size:auto_60px] [content-visibility:auto]"><button type="button" aria-pressed={c.id === selected} onClick={() => onSelect(c.id)} className={`w-full py-2.5 pr-2 text-left text-sm hover:text-primary ${c.id === selected ? 'font-bold text-primary' : ''}`}>{c.name}<span className="block font-normal text-muted">{c.sector ?? 'Sektör bilinmiyor'}{c.addresses[0] && `, ${c.addresses[0].address}`}</span></button></li>)}
      </ul>
      {!list.length && <p className="py-4 text-sm text-muted">Bu filtreyle firma bulunamadı.</p>}
    </section>
  );
}
