'use client';
import Image from 'next/image';
import { useRef, useState, type KeyboardEvent } from 'react';

const ITEMS: [string, string, string, string][] = [
  ['ag', 'Endüstriyel simbiyoz ağı', 'Kaynak ile ihtiyaç arasındaki bağı gerekçesiyle gösterir.', 'Kurallar malzeme, kalite, miktar, tarih ve yasal sınıfı tek tek denetler. Elenen adayın neden elendiği de yazılıdır.'],
  ['sim', 'SİM yapay zekâ asistanı', 'Cümleyle sorarsınız; sonucu ve taslağı hazırlar.', 'Temel sorgular kurallarla çalışır. Dil modeli isteğe bağlıdır ve hiçbir işlemi sizin yerinize onaylamaz.'],
  ['pazar', 'Kaynak pazaryeri', 'Fazla stok, yan ürün ve ihtiyaç aynı yerde.', 'İlan miktarı, kalitesi, tarihi ve yasal sınıfıyla açılır. Teklif ve karşı teklif platformda yürür.'],
  ['firma', 'Firma ve üretim ekosistemi', 'Her firmanın ne ürettiği, ne aldığı, ne verebildiği.', 'Profiller ürün, süreç, girdi ve çıktıdan oluşur. Örnek, araştırma ve firma kaydı birbirinden ayrı etiketlenir.'],
  ['harita', '3D dijital sanayi haritası', 'Bölgenin gerçek yolları ve bina tabanları üzerinde.', 'Firmaları, bağları ve enerjiyi aynı haritada görürsünüz. Konumu doğrulanmamış firma temsili olarak işaretlenir.'],
  ['lojistik', 'Ortak lojistik organizasyonu', 'Anlaşmadan teslim onayına kadar sevkiyat takibi.', 'Yüke uygun taşıyıcı, kapasite ve tahmini ücretle listelenir. Saatleri ve yönü uyan yükler için ortak sevkiyat önerilir.'],
  ['enerji', 'Enerji ve karbon analizi', 'Tüketim, tepe yük ve üretim dışı tüketim.', 'Kayıtlar CSV ile veya elle girilir. Karbon hesabı hangi katsayıyı kullandığını söyler; katsayı yoksa sonuç üretmez.'],
  ['yonetim', 'Bölge yönetim paneli', 'Başvurular, görünürlük ve veri güveni tek ekranda.', 'Yönetim firmaları onaylar ve toplu göstergeleri izler. Firmaların özel tekliflerini görmez.'],
];
export function Modules() {
  const [at, setAt] = useState(0); const tabs = useRef<(HTMLButtonElement | null)[]>([]); const [id, name, lead, body] = ITEMS[at]!;
  const key = (e: KeyboardEvent) => { const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: ITEMS.length - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); const n = (to + ITEMS.length) % ITEMS.length; setAt(n); tabs.current[n]?.focus(); };
  return (
    <div className="lp-mods">
      <div role="tablist" aria-label="Platform modülleri" aria-orientation="vertical" className="lp-tabs" onKeyDown={key}>{ITEMS.map(([k, n], i) => <button key={k} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`tab-${k}`} aria-selected={i === at} aria-controls="modul" tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>{n}</button>)}</div>
      <div role="tabpanel" id="modul" aria-labelledby={`tab-${id}`} tabIndex={0} className="lp-mod">
        <div className="lp-shot" key={id}><Image src={`/landing/app-${id}.webp`} alt={`${name} ekranı, örnek veriyle`} width={1440} height={900} unoptimized loading="lazy" /></div>
        <div className="lp-mod-text"><h3>{lead}</h3><p>{body}</p></div>
      </div>
    </div>
  );
}
