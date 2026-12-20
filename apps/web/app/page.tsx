import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import Image from 'next/image';
import Link from 'next/link';
import { Graph } from '@/components/landing/graph';
import { Modules } from '@/components/landing/modules';
import { Brand, Nav } from '@/components/landing/nav';
import { NightChart } from '@/components/landing/night-chart';
import { SimDemo } from '@/components/landing/sim-demo';
import { Story } from '@/components/landing/stage';
import { FAQ, LINKS } from '@/lib/landing/content';
import { researchSummary } from '@/lib/landing/research';
import { DESCRIPTION, SITE_URL } from '@/lib/site';
import './landing.css';

const display = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], variable: '--font-display' });
export const dynamic = 'force-static';
export const metadata: Metadata = {
  title: { absolute: 'SİMBİYOZ | Sanayi bölgeleri için iş birliği platformu' }, description: DESCRIPTION, alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'tr_TR', url: '/', siteName: 'SİMBİYOZ', title: 'Sanayiyi birbirine bağlıyoruz.', description: DESCRIPTION },
  twitter: { card: 'summary_large_image', title: 'Sanayiyi birbirine bağlıyoruz.', description: DESCRIPTION },
};
const PROBLEMS: [string, string][] = [['Kullanılmayan stok', 'Depoda yer tutar, değeri her ay düşer.'], ['Birbirinden habersiz üreticiler', 'Aynı malzemenin satıcısı ve alıcısı komşudur, tanışmaz.'], ['Verimsiz kaynak kullanımı', 'Yeniden kullanılabilecek malzeme atık olarak çıkar.'], ['Gereksiz lojistik maliyeti', 'Kısa mesafeye yarım yüklü ayrı ayrı araç gider.'], ['Boş üretim kapasitesi', 'Bir tesiste tezgâh beklerken diğeri fason arar.'], ['Parçalı enerji ve karbon verisi', 'Fatura, sayaç ve tablo aynı yerde buluşmaz.']];
const GAINS: [string, string, string][] = [['Yeniden değerlendirilen kaynak', 'Artan malzeme başka bir üretimin girdisi olur.', 'Teslim edilen miktar'], ['Daha düşük ham madde maliyeti', 'Birincil malzemenin yerine uygun ikincil malzeme geçer.', 'Anlaşılan fiyat'], ['Ortak lojistik', 'Yakın yükler aynı araçta toplanır.', 'Sevkiyat ve taşıyıcı'], ['Enerji verimliliği', 'Tepe yük ve üretim dışı tüketim görünür.', 'Saatlik tüketim kaydı'], ['Daha az emisyon potansiyeli', 'Birincil üretim ve taşıma azalabilir.', 'Miktar ve kaynaklı katsayı'], ['Bölgesel ekonomik iş birliği', 'Alışveriş bölge içinde kalır.', 'Tamamlanan anlaşma']];
const AUDIENCE: [string, string, string[]][] = [['Üretici firmalar', 'Artanı gelire, ihtiyacı yakın bir tedariğe çevirin.', ['Yakındaki ikincil kaynaklara erişim', 'Bekleyen stok için alıcı adayları', 'Boş tezgâh saatini paylaşma', 'Teklif ve teslim kaydı']], ['Sanayi bölgesi yönetimleri', 'Bölgenizde ne üretildiğini ve ne aktığını görün.', ['Firma başvurusu ve görünürlük yönetimi', 'Kaynak akışlarının toplu görünümü', 'Veri güveni göstergeleri', 'Sürdürülebilirlik raporuna kaynaklı veri']], ['Lojistik ve hizmet sağlayıcıları', 'Dağınık talepleri planlanabilir işe dönüştürün.', ['Kapasiteye uygun yükler', 'Aynı bölgede birleşebilecek sevkiyatlar', 'Yükleme ve teslim onayı', 'Ön işlem hizmetine görünür talep']]];
const FUTURE: [string, string][] = [['Ortak satın alma', 'Benzer ihtiyaçları tek talepte toplama'], ['Atık ısı', 'Bir tesisin ısısını diğerinin sürecine bağlama'], ['Su simbiyozu', 'Kalite ve debiye göre yeniden kullanım'], ['IoT ve canlı sayaç', 'Tüketimi elle girmeden izleme'], ['Yol ağında rota', 'Ortak sevkiyatı gerçek yol mesafesiyle planlama']];
const n = (v: number) => new Intl.NumberFormat('tr-TR').format(v);

export default function Landing() {
  const r = researchSummary(); const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', name: 'SİMBİYOZ', url: SITE_URL, inLanguage: 'tr', description: DESCRIPTION }, { '@type': 'WebApplication', name: 'SİMBİYOZ', url: SITE_URL, applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: 'tr', description: DESCRIPTION }, { '@type': 'FAQPage', mainEntity: FAQ.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) }] };
  const top = Math.max(...r.status.map(([, v]) => v));
  return (
    <div className={`lp ${display.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <a href="#icerik" className="lp-skip">İçeriğe geç</a>
      <Nav />
      <main id="icerik">
        <Story chart={<NightChart />}
          hero={<><h1>Sanayiyi birbirine bağlıyoruz.</h1><p>SİMBİYOZ, sanayi bölgelerindeki işletmeleri yapay zekâ destekli ortak bir üretim ekosisteminde buluşturur. Kaynakları, enerjiyi ve üretim kapasitesini daha verimli kullanmalarını sağlar.</p><div className="lp-cta"><a href="#sim" className="lp-btn">Demoyu İncele</a><a href="#platform" className="lp-btn lp-btn-2">Platformu Keşfet</a></div></>}
          end={<><h2>Tek tek fabrikalar değil, birlikte çalışan bir bölge.</h2><p>Kaynak, lojistik, enerji ve iş birliği aynı ağda. Çizgiler olası bağları anlatan bir örnektir.</p><div className="lp-cta"><a href="#sim" className="lp-btn">Bağları kendiniz kurun</a></div></>} />

        <section className="lp-sec lp-problem"><h2>Sorun atık değil, <br />bilginin kapıda kalması.</h2><dl>{PROBLEMS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></section>

        <section className="lp-sec" id="platform"><div className="lp-head"><h2>Bağı bulan, anlaşmayı yürüten tek platform</h2><p>Aşağıdakiler çalışan uygulamanın ekran görüntüleri. İçlerindeki firmalar ve sayılar örnek veridir.</p></div><Modules />
          <div className="lp-future"><h3>Sırada ne var</h3><p>Bunlar henüz kullanılamıyor, geliştirme planında.</p><ul>{FUTURE.map(([t, d]) => <li key={t}><strong>{t}</strong>{d}</li>)}</ul></div></section>

        <section className="lp-simsec" id="sim"><div className="lp-sec"><div className="lp-head"><h2>SİM&apos;e sorun, harita yanıtlasın</h2><p>Giriş gerekmez. Bu bir demodur: yanıtlar önceden hazırlanmıştır, yapay zekâ servisine istek gitmez, tesisler ve sayılar kurgudur.</p></div><SimDemo /></div></section>

        <section className="lp-sec" id="nasil-calisir"><div className="lp-head"><h2>İlan aramaz, ilişki keşfeder</h2><p>İlan sitesi yalnız yazılanı bulur. SİMBİYOZ malzemeler, işlemler ve firmalar arasında bir bilgi grafı kurar, henüz kimsenin fark etmediği yolu gösterir.</p></div><Graph /></section>

        <section className="lp-pilot" id="pilot"><div className="lp-sec"><div className="lp-pilot-grid">
          <div><h2>İlk çalışma alanı: Antalya Organize Sanayi Bölgesi</h2><p>Bölgedeki firmaları, kullandıkları ve çıkardıkları malzemeleri açık kaynaklardan derledik. Bunlar araştırma kayıtlarıdır; müşteri, üye veya yapılmış işlem sayısı değildir.</p>
            <dl className="lp-nums"><div><dt>araştırılan firma</dt><dd>{n(r.companies)}</dd></div><div><dt>malzeme türü</dt><dd>{n(r.materials)}</dd></div><div><dt>girdi ve çıktı kaydı</dt><dd>{n(r.flows)}</dd></div><div><dt>aday bağlantı</dt><dd>{n(r.links)}</dd></div></dl></div>
          <figure><Image src="/landing/zone.svg" alt="Antalya OSB planı: yollar ve bina tabanları" width={3400} height={5100} unoptimized loading="lazy" /><figcaption>Bina tabanları ve yollar © OpenStreetMap katkıcıları</figcaption></figure>
        </div>
          <div className="lp-proof"><div><h3>Aday bağlantılar ne durumda?</h3><table><thead className="sr-only"><tr><th>Durum</th><th>Bağlantı</th></tr></thead><tbody>{r.status.map(([t, v]) => <tr key={t}><th scope="row">{t}</th><td><i style={{ width: `${Math.max(0.6, (v / top) * 78)}%` }} />{n(v)}</td></tr>)}</tbody></table></div>
            <p>{n(r.flows)} kaydın {n(r.verified)} tanesi kaynakta doğrudan yazıyor. {n(r.inferred)} tanesi üretim türünden çıkarılmış teknik tahmindir. Uygulama bu farkı her kayıtta gösterir.</p></div>
        </div></section>

        <section className="lp-sec" id="surdurulebilirlik"><div className="lp-head"><h2>Etki, teslimden sonra yazılır</h2><p>Öngörülen fayda ile gerçekleşen fayda ayrı tutulur. Bir kaynak el değiştirip teslim edilmeden tasarruf olarak sayılmaz.</p></div>
          <div className="lp-trips"><Trips /><div><h3>Öngörülen</h3><p>Eşleşme anında hesaplanır. Varsayımı ve katsayısı yanında yazar, değişebilir.</p><h3>Gerçekleşen</h3><p>Teslim onayından sonra, taşınan miktarla hesaplanır. Yayımlayacağımız doğrulanmış bir toplam henüz yok.</p></div></div>
          <div className="lp-table"><table><thead><tr><th>Kazanım</th><th>Nereden gelir</th><th>Neyle ölçülür</th></tr></thead><tbody>{GAINS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody></table></div></section>

        <section className="lp-sec" id="cozumler"><div className="lp-head"><h2>Üç taraf, aynı ağ</h2></div><div className="lp-aud">{AUDIENCE.map(([t, d, list]) => <article key={t}><h3>{t}</h3><p>{d}</p><ul>{list.map((x) => <li key={x}>{x}</li>)}</ul></article>)}</div><p className="lp-small">Ücretlendirme henüz belirlenmedi.</p></section>

        <section className="lp-sec lp-faq" id="sss"><h2>Sıkça sorulan sorular</h2><div>{FAQ.map(([q, a]) => <details key={q} name="sss"><summary>{q}</summary><p>{a}</p></details>)}</div></section>

        <section className="lp-final"><div className="lp-sec"><h2>Birlikte üreten sanayi, daha güçlü bir gelecek.</h2><div className="lp-cta"><Link href="/register" className="lp-btn lp-btn-inv">Platforma Katıl</Link><a href="#sim" className="lp-btn lp-btn-line">Demoyu İncele</a>{contact && <a href={`mailto:${contact}`} className="lp-btn lp-btn-line">İletişime Geç</a>}</div></div></section>
      </main>
      <footer className="lp-foot"><div className="lp-sec"><div><Brand /><p id="hakkimizda">SİMBİYOZ, sanayi bölgelerinde kaynak paylaşımını kolaylaştırmak için geliştirilen bir yazılım projesidir. İlk çalışma alanı Antalya OSB araştırma verisidir.</p></div>
        <nav aria-label="Alt menü">{LINKS.map(([href, label]) => <a key={href} href={href}>{label}</a>)}<Link href="/login">Giriş Yap</Link><Link href="/register">Firma kaydı</Link>{contact && <a href={`mailto:${contact}`}>İletişim</a>}</nav></div></footer>
    </div>
  );
}

/** Ayrı seferler ile ortak sefer: iki küçük şema, sayı iddiası içermez. */
function Trips() {
  const spots = [[60, 50], [60, 120], [60, 190]] as const;
  return <svg viewBox="0 0 640 260" role="img" aria-label="Solda üç tesisten üç ayrı sefer, sağda üç tesisi dolaşan tek ortak sefer">
    <text x="20" y="250">Ayrı seferler</text><text x="360" y="250">Ortak sefer</text>
    {spots.map(([x, y], i) => <g key={y}><path d={`M${x + 22} ${y}L238 120`} className="t-old" /><rect x={x - 22} y={y - 16} width="44" height="32" className="t-box" /><rect x={x + 318} y={y - 16} width="44" height="32" className="t-box" />{i < 2 && <path d={`M${x + 340} ${y + 16}V${y + 54}`} className="t-new" />}</g>)}
    <path d="M422 190H520Q560 190 560 160V142" className="t-new" /><path d="M551 152L560 138L569 152" className="t-new" /><rect x="238" y="98" width="52" height="44" className="t-end" /><rect x="534" y="92" width="52" height="44" className="t-end" /></svg>;
}
