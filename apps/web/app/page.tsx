import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import Image from 'next/image';
import Link from 'next/link';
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
/** Benzer çözümler kategori düzeyinde: firma adı ve pazar payı iddiası yok. */
/** Dünya ve Türkiye'den örnekler; yalnız kamuya açık kaynaklardaki bilgiler (Aralık 2026). Son satır SİMBİYOZ. */
const RIVALS: [string, string, string, string][] = [
  ['Kalundborg Simbiyozu', 'Danimarka', 'Fabrikalar enerji, su ve malzemeyi birbiriyle paylaşıyor. Bağlar yıllar içinde tek tek kuruldu.', 'Olası bağları yazılımla baştan gösterir.'],
  ['NISP', 'İngiltere', 'Uzmanlar, ortak bir veri tabanı üzerinden firmaları eşleştiriyor.', 'Firma platformu kendisi kullanır, uzmana bağlı kalmaz.'],
  ['Excess Materials Exchange', 'Hollanda', 'Fazla malzeme ve atık için dijital pazaryeri.', 'İlan beklemez, OSB verisinden eşleşme önerir.'],
  ['Materials Marketplace', 'ABD', 'Şirketler arasında malzeme takası platformu.', 'Aynı OSB içindeki komşulara ve ortak taşımaya odaklanır.'],
  ['İzmir Endüstriyel Simbiyoz Projesi', 'Türkiye', 'Kalkınma ajansı projesi; eğitim ve çalıştaylarla yürüyor.', 'Proje bitince durmaz, sürekli çalışan bir uygulamadır.'],
  ['Bursa Endüstriyel Simbiyoz Programı', 'Türkiye', 'Anket ve firma ziyaretleriyle danışmanlık desteği.', 'Bilgiyi her an güncel bir dijital kayıtta tutar.'],
  ['SİMBİYOZ', 'Türkiye', 'Eşleşme, teklif, ortak sevkiyat ve etki ölçümü tek platformda.', 'Bu adımların hepsini tek uygulamada birleştirir.'],
];
const SOURCES: [string, string][] = [['Kalundborg', 'https://www.symbiosis.dk/en/'], ['NISP', 'https://ec.europa.eu/environment/enveco/resource_efficiency/pdf/business/RE_in_Business_M1_IndustrialSymbiosis.pdf'], ['EME', 'https://www.weforum.org/stories/2021/07/this-dating-site-helps-recycle-your-waste/'], ['Materials Marketplace', 'https://sustainablebrands.com/read/new-online-marketplace-will-allow-us-companies-to-exchange-underutilized-materials'], ['İZKA', 'https://endustriyelsimbiyoz.ikvp.izka.org.tr/en/about-us'], ['BEBKA', 'https://bebka.org.tr/en/bebka-launches-industrial-symbiosis-initiative-in-bursa/']];
/** Araştırma bulgusu ve uygulamadaki karşılığı. */
const SOLVE: [string, string][] = [['Çıktılar kayıt altında değil, firmalar birbirinin kaynağını görmüyor.', 'Firma profili ve kaynak envanteri: her firma girdisini, çıktısını ve boş kapasitesini tek yerde tanımlar.'], ['Bir firmanın çıktısı, komşusunun girdisi.', 'Bilgi grafı tabanlı eşleştirme: malzeme, süreç ve kalite bilgisinden ilan açılmamış ilişkileri de aday olarak gösterir.'], ['Bağlantıların çoğu ön işlem veya aracı gerektiriyor.', 'Teklif, anlaşma ve sevkiyat akışı: ön işlem ihtiyacını belirtir, hizmet sağlayıcıyı ve taşıyıcıyı sürece dahil eder.'], ['Kısa mesafeye ayrı ayrı araç gidiyor.', 'Ortak lojistik: aynı zaman aralığına denk gelen yükleri tek sevkiyatta birleştirmeyi önerir.'], ['Verinin çoğu çıkarım, doğrulanmış kayıt az.', 'Kanıt düzeyi: her kayıt doğrulanmış, çıkarım veya bilinmiyor olarak etiketlenir; firma onayı olmadan kesinleşmez.']];
/** Ekip: ad, rol, okul ve bölüm. */
const TEAM: [string, string, string][] = [['Koray Çalap', 'Full Stack Developer', 'Akdeniz Üniversitesi · Makine Mühendisliği, 2. sınıf'], ['Kaan Resul Karaçomak', 'Full Stack Developer', 'Akdeniz Üniversitesi · Yönetim Bilişim Sistemleri, 4. sınıf'], ['Barış Sarı', 'Full Stack Developer', 'Akdeniz Üniversitesi · Yönetim Bilişim Sistemleri']];
const initials = (name: string) => name.split(' ').filter(Boolean).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('');
const COSTS: [string, string][] = [['Barındırma ve veritabanı', 'Sunucu, yedekleme, alan adı ve güvenli bağlantı.'], ['Geliştirme ve bakım', 'Web ve mobil uygulama, güvenlik güncellemeleri, destek.'], ['Veri hazırlama ve saha doğrulaması', 'Firma görüşmeleri, malzeme bilgisinin kontrolü, harita verisi.'], ['Yapay zekâ kullanımı', 'Varsayılan olarak kapalı; açıldığında günlük çağrı sınırıyla çalışır.'], ['Hukuki uyum ve güvenlik', 'KVKK süreçleri, sözleşmeler, güvenlik denetimi.'], ['Pilot ve bölge ilişkileri', 'Bölge yönetimiyle çalışma, firma eğitimi ve kullanıcı desteği.']];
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
          hero={<><h1>Sanayiyi birbirine bağlıyoruz.</h1><p>SİMBİYOZ, aynı sanayi bölgesindeki firmaların atığını, ihtiyacını ve boş kapasitesini yapay zekâ desteğiyle eşleştirir. Bir firmanın atığı, komşusunun ham maddesi olur.</p><div className="lp-cta"><a href="#sim" className="lp-btn">Demoyu İncele</a><a href="#platform" className="lp-btn lp-btn-2">Platformu Keşfet</a></div></>}
          end={<><h2>Tek tek fabrikalar değil, birlikte çalışan bir bölge.</h2><p>Kaynak, lojistik, enerji ve iş birliği tek ağda buluşur. Çizgiler olası bağları gösteren bir örnektir.</p><div className="lp-cta"><a href="#sim" className="lp-btn">Bağları kendiniz kurun</a></div></>} />

        <section className="lp-sec lp-team" id="takim"><div className="lp-head"><h2><span className="lp-eyebrow">01 · Takım Tanıtımı</span>SİMBİYOZ&apos;u geliştiren ekip</h2></div>
          <ul>{TEAM.map(([name, role, school]) => <li key={name}><i aria-hidden>{initials(name)}</i><div><h3>{name}</h3><p>{role}</p><p className="lp-small">{school}</p></div></li>)}</ul></section>

        <section className="lp-sec lp-problem"><h2><span className="lp-eyebrow">02 · Proje Tanıtımı</span>Sorun atık değil, <br />bilginin kapıda kalması.</h2><dl>{PROBLEMS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></section>

        <section className="lp-sec lp-need" id="ihtiyac"><div className="lp-head"><h2>Projenin çıkış noktası: sahadan derlenen veri</h2><p>Antalya OSB&apos;deki {n(r.companies)} firmanın üretim bilgisini açık kaynaklardan derleyip malzeme malzeme inceledik. Tablo net: atık ve ihtiyaç aynı bölgede, ama aralarında bağ yok. SİMBİYOZ bu tablodan doğdu.</p></div>
          <ol>
            <li><span>{n(r.need.outputFirms)}</span><h3>firmada değerlendirilebilir çıktı</h3><p>Firmaların büyük çoğunluğunda en az bir atık, yan ürün veya ikincil ham madde kaydı bulunuyor. {n(r.need.outputFirmsVerified)} firmada bu bilgi kaynakta doğrudan yer alıyor; diğerleri üretim sürecinden yapılan teknik çıkarımdır.</p></li>
            <li><span>{n(r.need.sharedMaterials)}</span><h3>malzeme hem çıktı hem girdi</h3><p>Bu malzemeler bir firmada çıktı olarak oluşurken bölgedeki başka bir firmada girdi olarak kullanılıyor. Arz ve talep aynı bölgede, birbirinden habersiz duruyor.</p></li>
            <li><span>{n(r.links)}</span><h3>olası iş birliği, {n(r.need.linkedFirms)} firma arasında</h3><p>Araştırma {n(r.need.givers)} veren ve {n(r.need.takers)} alıcı firma arasında aday bağlantı ortaya koyuyor. Bunlardan yalnız {n(r.need.documented)} tanesi bugün kaynakta belgelenmiş bir akış.</p></li>
            <li><span>{n(r.need.preprocess)}</span><h3>bağlantı ön işlem veya aracı gerektiriyor</h3><p>Firmaları tanıştırmak tek başına yetmiyor. Bağlantıların çoğu ayrıştırma, temizleme, analiz veya taşıma gibi bir ara adım olmadan hayata geçemiyor.</p></li>
          </ol>
          <p className="lp-limit"><strong>Verinin sınırı:</strong> Kayıtlar miktar, fiyat ve firmaların katılım isteği hakkında bilgi içermez. Bunlar pilot görüşmeleri ve platformun ilk gerçek kullanım verisiyle ölçülecektir.</p></section>

        <section className="lp-pilot" id="pilot"><div className="lp-sec"><div className="lp-pilot-grid">
          <div><h2>İlk çalışma alanı: Antalya Organize Sanayi Bölgesi</h2><p>Pilot bölgemizdeki firmaları, kullandıkları ve çıkardıkları malzemeleri açık kaynaklardan derledik. Bu sayılar araştırma kaydıdır; müşteri, üye veya gerçekleşmiş işlem değildir.</p>
            <dl className="lp-nums"><div><dt>araştırılan firma</dt><dd>{n(r.companies)}</dd></div><div><dt>malzeme türü</dt><dd>{n(r.materials)}</dd></div><div><dt>girdi ve çıktı kaydı</dt><dd>{n(r.flows)}</dd></div><div><dt>aday bağlantı</dt><dd>{n(r.links)}</dd></div></dl></div>
          <figure><Image src="/landing/zone.svg" alt="Antalya OSB planı: yollar ve bina tabanları" width={3400} height={5100} unoptimized loading="lazy" /><figcaption>Bina tabanları ve yollar © OpenStreetMap katkıcıları</figcaption></figure>
        </div>
          <div className="lp-proof"><div><h3>Aday bağlantılar ne durumda?</h3><table><thead className="sr-only"><tr><th>Durum</th><th>Bağlantı</th></tr></thead><tbody>{r.status.map(([t, v]) => <tr key={t}><th scope="row">{t}</th><td><i style={{ width: `${Math.max(0.6, (v / top) * 78)}%` }} />{n(v)}</td></tr>)}</tbody></table></div>
            <p>{n(r.flows)} kaydın {n(r.verified)} tanesi kaynakta doğrudan yazıyor. {n(r.inferred)} tanesi üretim türünden çıkarılmış teknik tahmindir. Uygulama bu farkı her kayıtta gösterir.</p></div>
        </div></section>

        <section className="lp-sec lp-need" id="nasil-calisir"><div className="lp-head"><h2>Veriden çözüme: SİMBİYOZ bu tabloya nasıl yanıt veriyor?</h2><p>Araştırmada gördüğümüz her sorunun karşılığını platforma bir işlev olarak koyduk. Tablodaki işlevlerin hepsi bugün çalışan uygulamada var.</p></div>
          <div className="lp-table"><table><thead><tr><th>Tespit</th><th>Platformdaki yanıt</th></tr></thead><tbody>{SOLVE.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody></table></div></section>

        <section className="lp-sec" id="platform"><div className="lp-head"><h2><span className="lp-eyebrow">03 · Fonksiyonlar</span>Bağı bulan, anlaşmayı yürüten tek platform</h2><p>Eşleşmeden teklife, sevkiyattan etki raporuna kadar bütün süreç tek uygulamada. Ekran görüntülerindeki firmalar ve sayılar örnek veridir.</p></div><Modules />
          <div className="lp-future"><h3>Sırada ne var</h3><p>Bunlar henüz kullanılamıyor, geliştirme planında.</p><ul>{FUTURE.map(([t, d]) => <li key={t}><strong>{t}</strong>{d}</li>)}</ul></div></section>

        <section className="lp-simsec" id="sim"><div className="lp-sec"><div className="lp-head"><h2>SİM&apos;e sorun, harita yanıtlasın</h2><p>Bir soru seçin, yanıtı haritada görün. Bu bir demodur: yanıtlar önceden hazırlanmıştır, yapay zekâ servisine istek gitmez, tesisler ve sayılar kurgudur.</p></div><SimDemo /></div></section>

        <section className="lp-sec" id="rakipler"><div className="lp-head"><h2><span className="lp-eyebrow">04 · Yenilikler</span>Rakip analizi: dünyadan ve Türkiye&apos;den örnekler</h2><p>Endüstriyel simbiyoz dünyada ve Türkiye&apos;de denendi. Örneklerin çoğu uzmana ya da süreli bir projeye bağlı veya yalnızca bir ilan pazaryeri. SİMBİYOZ ise OSB içinde sürekli çalışır ve süreci eşleşmeden teslime kadar yürütür.</p></div>
          <div className="lp-table lp-rivals"><table><thead><tr><th>Örnek</th><th>Ülke</th><th>Ne yapıyor?</th><th>SİMBİYOZ&apos;un farkı</th></tr></thead><tbody>{RIVALS.map(([a, b, c, d], i) => <tr key={a} data-us={i === RIVALS.length - 1 || undefined}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td></tr>)}</tbody></table></div>
          <p className="lp-small lp-src">Kullanıcı sayısı, pazar payı ve fiyat kıyası için doğrulanmış veri gerekir; pilotta güncellenecek. Kaynaklar: {SOURCES.map(([t, u], i) => <span key={u}>{i ? ', ' : ''}<a href={u} target="_blank" rel="noreferrer">{t}</a></span>)}</p></section>

        <section className="lp-sec" id="surdurulebilirlik"><div className="lp-head"><h2><span className="lp-eyebrow">05 · Kazanımlar</span>Etkiyi nasıl ölçüyoruz: önce öngörü, teslimden sonra gerçek sonuç</h2><p>Faydayı iki aşamada hesaplıyoruz: eşleşmede öngörü, teslimden sonra gerçek sonuç. Malzeme alıcıya ulaşmadan tasarruf sayılmaz; bu yüzden raporladığımız her rakam gerçekleşmiş bir işleme dayanır.</p></div>
          <div className="lp-trips"><Trips /><div><h3>1. Öngörülen etki: eşleşme anında</h3><p>Platform olası tasarrufu malzeme, miktar ve mesafeye göre hesaplar. Kullanılan varsayım ve katsayı kaynağıyla birlikte gösterilir. Bu değer bir karar desteğidir, sonuç değildir.</p><h3>2. Teslim onayı</h3><p>Malzeme alıcıya ulaştığında teslim onaylanır ve taşınan gerçek miktar kayda geçer.</p><h3>3. Gerçekleşen etki: teslimden sonra</h3><p>Tasarruf, onaylanan miktar ve kaynaklı katsayıyla yeniden hesaplanır. Bölge yönetimi bu kayıtları sürdürülebilirlik raporunda kullanabilir. Pilot öncesinde olduğumuz için yayımlanmış bir toplam henüz yoktur.</p></div></div>
          <div className="lp-table"><table><thead><tr><th>Kazanım</th><th>Nereden gelir</th><th>Neyle ölçülür</th></tr></thead><tbody>{GAINS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody></table></div></section>

        <section className="lp-sec" id="cozumler"><div className="lp-head"><h2>Üç taraf, aynı ağ</h2></div><div className="lp-aud">{AUDIENCE.map(([t, d, list]) => <article key={t}><h3>{t}</h3><p>{d}</p><ul>{list.map((x) => <li key={x}>{x}</li>)}</ul></article>)}</div></section>

        <section className="lp-sec lp-biz" id="fiyatlandirma"><div className="lp-head"><h2><span className="lp-eyebrow">06 · Fiyatlandırma Analizi</span>Gelir modeli: abonelik</h2></div><div className="lp-biz-text"><p>SİMBİYOZ için abonelik tabanlı bir gelir modeli öngörüyoruz. Paket yapısı ve fiyatlandırma, demo sürecinin ardından platformun canlı kullanımından elde edilecek ilk gerçek verilerle, bölge yönetimleri ve firmalarla birlikte belirlenecektir.</p><p>Bu yaklaşım, fiyatı varsayıma değil, kullanıcıya sağlanan ölçülmüş değere dayandırmamızı sağlar.</p></div></section>

        <section className="lp-sec lp-biz" id="is-modeli"><div className="lp-head"><h2><span className="lp-eyebrow">07 · İş Değerlemesi</span>Maliyet kalemleri</h2><p>Tutarlar pilotun kapsamı netleştiğinde hesaplanacaktır; doğrulanmamış tahminlere yer verilmemiştir.</p></div><dl>{COSTS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></section>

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
