<div align="center">

# SİMBİO₂ · SanayiHub

**Canlı web:** [sanayi.koraycalap.com](https://sanayi.koraycalap.com)<br>
**Şifresiz deneme:** [Üç test hesabıyla giriş yap](https://sanayi.koraycalap.com/login)<br>
**Android APK:** Yakında. APK yayımlandığında indirme bağlantısı burada paylaşılacak.

### Sanayi bölgeleri için akıllı endüstriyel iş birliği platformu

**Kaynak paylaşımı · Yapay zekâ · Endüstriyel ağ · Lojistik · Sürdürülebilirlik**

[Ekran görüntüleri](#ekran-görüntüleri) · [Proje vizyonu](#proje-vizyonu) · [Modüller](#modüller) · [Yapay zekâ](#yapay-zekâ-mimarisi) · [Teknik mimari](#teknik-mimari) · [Kurulum](#kurulum)

<br>

<img src="docs/screenshots/web/01-ana-sayfa-harita.webp" alt="SİMBİO₂ ana sayfası: yapay zekâ komut çubuğu, Antalya OSB 3B endüstriyel haritası ve sana özel eşleşmeler" width="92%">

<sub>SİMBİO₂ ana sayfası · AI komut çubuğu, Antalya OSB için 3B/2B endüstriyel harita ve sana özel eşleşme önerileri</sub>

</div>

> **Web V1.1 geliştirme dalı** · Aktif pilot Antalya Organize Sanayi Bölgesi (AOSB). ASBAŞ ayrı bir bölgedir. 454 araştırma firması ve 634 kaynak aktarımı adayı bulunuyor. Dört firmanın bina geometrisi kaynakla eşleşiyor. Diğer yerleşimler yalnız temsili görünümde gösterilir.
>
> [Kurulum ve API sözleşmeleri](docs/architecture/v1.1.md) · [Doğrulanan kapsam ve açık işler](docs/plans/HANDOFF.md) · [Server 2 hazırlığı](docs/architecture/deployment.md)

## Bir bakışta

Aynı sanayi bölgesindeki fabrikalar birbirinin fazla stokunu, yan ürününü, boş makine kapasitesini ve enerji fırsatını çoğu zaman bilmez. SİMBİO₂ bu bilgiyi tek ağda toplar, kanıtıyla birlikte sunar ve tarafları anlaşmaya kadar götürür.

| | Ne sunar? |
| --- | --- |
| 🗺️ **Canlı endüstriyel harita** | Antalya OSB'de firmaları ve aralarındaki kaynak akışlarını 2B/3B haritada gösterir. Kaynaklı bina geometrisi ile temsili yerleşim ayrı etiketlenir. |
| 🤖 **SİM Asistan** | "Yakınımda 500 kg 6061 alüminyum levha arayan var mı?" gibi cümleleri anlar; sonucu harita, aday kartı ve gerekçeyle birlikte getirir. Yazma işlemleri önizleme ve onay ister. |
| ♻️ **Kaynak pazarı ve eşleşme** | Fazla stok, yan ürün ve ihtiyaçlar için ilan/talep açılır. Simbiyoz motoru ilan açılmadan da aday önerir; puan açıklanabilir bir sıralamadır. |
| 🤝 **Teklif ve lojistik** | Görüşme, teklif ve karşı teklif; ardından taşıyıcı seçimi, rota ve teslim takibi tek akışta ilerler. |
| ⚡ **Enerji ve etki** | Tüketim, pik güç ve karbon etkisi kaynağı ve kapsamı belli şekilde izlenir. Ölçüm yoksa uydurma değer gösterilmez, "ölçüm yok" yazılır. |
| 🏭 **Ortak kapasite ve satın alma** | Boştaki CNC, lazer, boya hattı gibi kapasite rezerve edilir; benzer talepler toplu alım adaylarına dönüşür. |
| 🏛️ **Bölge yönetimi** | Bölge yönetimi üyelikleri, ağ kapsamını ve toplulaştırılmış göstergeleri izler; firmaların özel verilerine otomatik erişim kazanmaz. |
| 📱 **Mobil uygulama** | Aynı API'yi kullanan Expo istemcisi: pazar, eşleşme, mesaj, enerji ve lojistik. Çevrimdışı yerel demo moduyla denenebilir. |

## Ekran görüntüleri

### Web

Ekranlar demo hesabıyla, örnek ve araştırma verisi üzerinde alınmıştır. Örnek ilanlar, enerji değerleri ve fotoğraflar arayüzde "örnek/demo" olarak işaretlidir. Gerçek bir işlem veya ölçüm değildir.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/web/02-sim-asistan.webp" alt="SİM Asistan: sohbet ve harita üzerinde sonuç kümeleri"><br><b>SİM Asistan</b><br><sub>Sohbet ve harita yan yana. Sorgunun sonucu haritada kümelenir, adaylar gerekçesiyle listelenir.</sub></td>
    <td width="50%"><img src="docs/screenshots/web/03-firma-agi.webp" alt="Firma ağı: firmalar ve ilişkilerin etkileşimli bağlantı grafı"><br><b>Firma ağı</b><br><sub>Firmalar ve olası kaynak ilişkileri etkileşimli bağlantı grafında. Düğüme tıklayınca iki tarafın kanıtı açılır.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/web/04-firma-detay.webp" alt="Firma detayı: kaynak akışları ve profil"><br><b>Firma profili</b><br><sub>Çıktılar, girdiler ve profil bilgileri kaynağıyla birlikte. Bilinmeyen miktar "bilinmiyor" olarak kalır.</sub></td>
    <td width="50%"><img src="docs/screenshots/web/05-kaynak-pazari.webp" alt="Kaynak pazarı: ilan kartları, filtreler ve arama"><br><b>Kaynak pazarı</b><br><sub>Fazla stok, yan ürün ve ekipman ilanları. Arama, filtre, kayıtlı ilanlar ve eşleşmeler.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/web/06-operasyonlar-lojistik.webp" alt="Operasyonlar: lojistik talepleri ve sevkiyat adımları"><br><b>Operasyonlar · Lojistik</b><br><sub>Sevkiyat planı, taşıyıcı seçimi, yükleme, teslim ve teslim belgeleri tek kartta.</sub></td>
    <td width="50%"><img src="docs/screenshots/web/07-enerji-analitik.webp" alt="Analitik: enerji tüketimi, dağılım ve uyarılar"><br><b>Enerji ve etki</b><br><sub>Günlük tüketim, tesis bazlı dağılım ve anomali uyarıları. Kaynak ve dönem her zaman görünür.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/web/08-bolge-yonetimi.webp" alt="Bölge yönetimi: firma kayıtları, yetki başvuruları ve açık ilanlar"><br><b>Bölge yönetimi</b><br><sub>Üyelikler, araştırma kapsamı, yetki başvuruları ve açık ilanlar. Yönetim toplulaştırılmış veriyi görür.</sub></td>
  </tr>
</table>

### Mobil

Expo SDK 58 istemcisi, web ile aynı yeşil görsel dili ve aynı REST API'yi kullanır. Aşağıdaki ekranlar uygulamanın **yerel demo modundan** (örnek veri, sunucu gerekmez) alınmıştır. Görüntüler Expo'nun web çıktısı üzerinden 390×844 telefon görünümünde üretildi. Fiziksel cihaz doğrulaması hâlâ açıktır, ayrıntı için [MOBILE-HANDOFF](docs/plans/MOBILE-HANDOFF.md) dosyasına bakın.

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/mobile/01-ana-sayfa.webp" alt="Mobil ana sayfa"><br><sub><b>Ana sayfa</b><br>SİM'e sor, hızlı eylemler, modül kısayolları</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile/02-sim-asistan.webp" alt="Mobil SİM Asistan sohbeti"><br><sub><b>SİM Asistan</b><br>Aday kartları, puan ve gerekçe</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile/03-eslesmeler.webp" alt="Mobil eşleşmeler listesi"><br><sub><b>Eşleşmeler</b><br>Arz/talep, kalite ve uygunluk durumu</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile/04-harita.webp" alt="Mobil göreli konum haritası"><br><sub><b>Harita</b><br>Göreli tesis konumları, ölçeksiz</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/mobile/05-kaynak-pazari.webp" alt="Mobil kaynak pazarı"><br><sub><b>Kaynak pazarı</b><br>İlan arama, filtre ve taslak</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile/06-enerji.webp" alt="Mobil enerji yönetimi"><br><sub><b>Enerji</b><br>Günlük tüketim, ölçümsüz günler açıkça işaretli</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile/07-lojistik.webp" alt="Mobil lojistik ve sevkiyat takibi"><br><sub><b>Lojistik</b><br>Sevkiyat takibi ve teslimat etkisi</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile/08-mesajlar.webp" alt="Mobil mesajlar ve teklif görüşmeleri"><br><sub><b>Mesajlar</b><br>Bildirimler ve teklif görüşmeleri</sub></td>
  </tr>
</table>

> Mobil harita, web'deki 3B sahnenin karşılığı değildir; ölçeksiz göreli konumlar gösterir. Sesli komut için yerel (native) derleme gerekir, Expo Go'da kullanılamaz.

## Proje vizyonu

SİMBİO₂, aynı sanayi bölgesinde faaliyet gösteren işletmeleri tek bir dijital ağda buluşturan, kaynakların ve üretim kapasitesinin daha verimli kullanılmasını amaçlayan B2B platformudur.

Geleneksel bir ilan platformundan farklı olarak şirketlerin faaliyet alanlarını, üretim süreçlerini, ihtiyaçlarını ve kullanılmayan kaynaklarını analiz ederek henüz fark etmedikleri iş birliği fırsatlarını keşfetmelerini sağlar.

Hedef yalnızca geri dönüşüm değil; kullanılabilir malzemelerin yeniden kullanımı, endüstriyel simbiyoz, ortak üretim kapasitesi, lojistik koordinasyonu, enerji verimliliği ve ölçülebilir ekonomik/çevresel faydadır.

| Sorun | SİMBİO₂ yaklaşımı |
| --- | --- |
| Komşu firmalar birbirlerinin kaynaklarını ve ihtiyaçlarını bilmiyor. | Doğrulanmış firma profilleri ve etkileşimli endüstriyel ağ. |
| Kullanılabilir stok ve üretim artıkları değerlendirilemiyor. | Satış, takas, bedelsiz devir ve talep pazaryeri. |
| İş birliği aramak zaman alıyor. | Kaan'ın fikri: proaktif simbiyoz motoru, kaynak profillerinden otomatik eşleşme. |
| Küçük sevkiyatlar için organizasyon zor. | Mevcut taşıyıcılarla uygun yük/araç seçimi, ortak rota ve teslim takibi. |
| Kullanıcı her işlem için ayrı ekran arıyor. | Metin ve ileride ses ile kullanılabilen merkezi AI asistanı. |
| Fayda ölçümü ve şirket verileri eksik. | Kaynağı belli gözlemler, tasarruf/karbon hesapları ve veri güveni. |

## Kullanıcılar ve yetkiler

| Kullanıcı | Yapabilecekleri |
| --- | --- |
| Firma yöneticisi | Tesis ve şirket profilini yönetir, ekip üyelerini yetkilendirir, ilan/talep açar, iş birliği önerilerini değerlendirir ve onaylar. |
| Firma çalışanı | Yetkisi dahilinde kaynak ekler, talepleri takip eder, teklif taslakları oluşturur ve AI asistanını kullanır. |
| Bölge yönetimi | Şirket üyeliklerini ve bölge ağını yönetir; toplulaştırılmış gösterge, ağ, kaynak akışı ve lojistik durumlarını izler. Özel firma verilerine otomatik erişim kazanmaz. |
| Lojistik sağlayıcı | Atanan, uygunluğu kontrol edilen taşıma taleplerini görüntüler; teklif, alım ve teslim süreçlerini yönetir (planlanan rol). |
| Platform yöneticisi | Sistem ayarları, doğrulama, veri ithalatı, moderasyon, AI kullanımı, audit ve destek süreçleri. |

Her firma kendi verisinin sahibi ve paylaşım görünürlüğünün kontrolündedir. Yetki denetimi API seviyesinde yapılır; sadece arayüzde bir menünün gizlenmesi güvenlik değildir.

## Modüller

**V1:** Web öncelikli ürün; **V2:** genişletilmiş web, mobil ve yeni endüstriyel hizmetler. Fazlar geliştirme planıdır, mevcut çalışırlık göstergesi değildir.

| Modül | Ne yapar? | Nasıl çalışır? | Faz |
| --- | --- | --- | --- |
| Ana panel / kontrol merkezi | Firmaya kendi sanayi ekosisteminin durumunu gösterir. | Açık ilanlar, bekleyen teklifler, yeni eşleşmeler, sevkiyatlar ve etki özetini birleştirir; hızlı işlemler sunar. | V1 |
| Kimlik ve firma yönetimi | Bölgeye ait şirketleri, tesisleri ve kullanıcıları kayıt altına alır. | Davet/kayıt → doğrulama → rol ve firma üyeliği. Şirket profiline ürün, proses, girdi, çıktı, kapasite, ekipman ve ihtiyaç eklenir. | V1 |
| Firma rehberi | Bölgedeki doğrulanmış işletmelerin keşfini sağlar. | Sektör, malzeme, faaliyet, konum ve paylaşılabilir profil alanlarına göre arama/filtreleme. | V1 |
| Harita ve ağ | Tesislerin konumunu ve potansiyel/gerçekleşmiş ilişkilerini gösterir. | Firma ve kaynak düğümleri; yönlü bağlantılar, ilişki türü, durum, kaynak ve mesafe. Öneri, onaylı ve tamamlanmış ilişkiler ayrılır. | V1 |
| Kaynak pazaryeri | Fazla stok, yan ürün, artan ham madde ve ikinci el ekipmanları değerlendirir. | Malzeme türü, kalite, miktar/birim, teslim koşulu, fotoğraf, belge ve fiyat/takas tercihiyle ilan yayınlanır. | V1 |
| İhtiyaç ve talepler | Firmaların ihtiyaçlarını satıcı aramasını beklemeden görünür kılar. | İstenen malzeme/ekipman, tolerans, miktar ve zaman aralığıyla talep açılır; mevcut kaynaklar taranır. | V1 |
| Kaan — Simbiyoz motoru | İlan açılmadan kaynak ve ihtiyaçları eşleştirebilir. | Profil + endüstriyel proses verilerinden kurallı bilgi grafı; uyumluluk filtresi, sıralama, gerektiğinde Gemini açıklaması. | V1 |
| Genel AI asistanı | Kullanıcıya platformda arama, analiz ve işlem hazırlama desteği verir. | Yetkili veriyi sorgular; sonuçları, önerileri ve işlem taslaklarını gösterir. Yazılı sohbet V1; sesle komut/yanıt V2. | V1/V2 |
| Teklifler ve görüşme | Firmaların iş birliğinin koşullarını kararlaştırmasını sağlar. | Öneri → görüşme → teklif/karşı teklif → kabul veya ret → kaynak devri/teslim planı. | V1 |
| Mesajlar ve bildirimler | İşlem taraflarını ve gerekli görevlileri güncel tutar. | Yeni eşleşme, teklif değişikliği, alım/teslim durumu; şirket ve üyelik yetkilerine göre bildirim. | V1 |
| Lojistik | Uygun taşıma hizmetini ve teslim sürecini koordine eder. | Yük, ağırlık, hacim, ekipman, zaman penceresi ve taşıyıcı uygunluğu; gerekirse birleştirilmiş rota, teklif ve teslim kanıtı. | V1 |
| Etki ve sürdürülebilirlik | Gerçekleşen işlemlerin kaynak, maliyet ve çevresel etkisini izler. | Birim dönüşümü, kaynak/taşıma maliyeti ve karşılaştırılabilir emisyon senaryoları. Tahmin, raporlanan veri ve ölçüm ayrı tutulur. | V1 |
| Bölge yönetim paneli | Pilot bölgenin platform ağını yönetir. | Doğrulama, ağ kapsamı, açık kaynak akışları, toplulaştırılmış istatistik ve taşıma koordinasyonu. | V1 |
| Veri yönetimi | Araştırma ve firma verilerini güvenilir kayıtlara dönüştürür. | Kaynak/provenans, birim, dönem, kapsam, doğrulama, mükerrer kayıt kontrolü ve inceleme. | V1 |
| Ortak üretim kapasitesi | Atıl CNC, lazer, test, boya, vinç, depo vb. kapasiteyi değerlendirir. | Donanım özellikleri, uygunluk takvimi, hizmet talebi ve rezervasyon. | V2 |
| Ortak satın alma | Benzer ihtiyaçları birleştirir. | Talep havuzu, tedarikçi teklifleri, katılım ve toplu satın alma koordinasyonu. | V2 |
| Enerji yönetimi | Anomali, tüketim, pik güç ve verimlilik fırsatlarını gösterir. | Önce CSV/sayaç verisi; üretim miktarı ve referans dönemle kıyas. Canlı sayaç entegrasyonu sonraki adım. | V2 |
| Atık ısı ve su simbiyozu | Bir tesisin ısı/su çıkışını başka bir tesisin ihtiyacıyla ilişkilendirir. | Sıcaklık, debi, kalite, süreklilik, mesafe ve mühendislik fizibilitesi; otomatik uygulama yok. | V2 |
| Mobil uygulama | Saha kullanıcılarının ağa erişimini kolaylaştırır. | Expo Router ile ortak API; ilan, eşleşme, bildirim, kamera ve teslim kanıtı; sesli asistan. | V2 |

### Web ekran haritası (tasarım için öneri)

| Alan | Ekranlar |
| --- | --- |
| Genel | Landing, giriş, firma kaydı, onboarding, ana panel |
| Ağ | Firma rehberi, firma detay/profil, harita, etkileşimli simbiyoz bağlantı grafı |
| Pazaryeri | Kaynak keşfi, ilan detay, ilan oluştur, ihtiyaçlarım, kayıtlı kaynaklar |
| İş birliği | Akıllı eşleşmeler, eşleşme detay/gerekçe, teklifler, görüşmeler, anlaşmalar |
| AI | Ana panelde hızlı asistan, ayrı konuşma ekranı, sonuç kartları, işlem önizlemesi |
| Operasyon | Lojistik istekleri, sevkiyat detay, rota ve teslim durumu, bildirimler |
| Analitik | Sürdürülebilirlik, ekonomik etki, veri güveni, aylık göstergeler ve kapasite |
| Yönetim | Şirket/üye/doğrulama, bölge paneli, veri inceleme, AI kullanım/kota ayarları |

Navigasyon, görsel kimlik, kesin route isimleri ve web/mobil layout bir sonraki tasarım aşamasında kesinleşecektir.

## Yapay zekâ mimarisi

Platformda iki farklı AI işlevi bulunur. İkisi aynı sunucu taraflı Gemini sağlayıcısını kullanabilir, fakat görevleri ayrıdır.

### 1. Endüstriyel simbiyoz motoru — Kaan'ın fikri

Motorun amacı kullanıcı henüz ilan açmamışken bile izinli firma profillerindeki süreçleri, girdileri ve çıktıları inceleyip yeni potansiyel iş birlikleri keşfetmektir.

```mermaid
flowchart TD
    A["Firma profilleri ve doğrulanmış araştırma"] --> B["Malzeme, proses, girdi, çıktı normalizasyonu"]
    B --> C["PostgreSQL endüstriyel bilgi grafı"]
    C --> D["Kurallı aday arama ve uyumluluk filtresi"]
    D --> E["Mesafe, miktar, uygunluk ve kanıta göre sıralama"]
    E --> F{"Gemini gerekli mi?"}
    F -->|Hayır| H["Kanıtlı eşleşme taslağı"]
    F -->|Evet ve kota uygun| G["Gemini: sınırlı aday analizi"]
    G --> H
    H --> I["Firma incelemesi ve kabul / ret"]
    I --> J["Teklif ve uygun lojistik planı"]
```

Bilgi grafında firmalar, tesisler, malzemeler ve üretim süreçleri arasındaki ilişkiler saklanır:

- `PRODUCES`: firma bir kaynak üretir;
- `CONSUMES`: firma bir kaynağı kullanır;
- `TRANSFORMS`: süreç bir girdiyi çıktıya dönüştürür;
- `POSSIBLY_SUBSTITUTES`: kaynak belirli koşullarda başka bir kaynağı ikame edebilir;
- `LOCATED_IN`: tesis ilgili sanayi bölgesinde bulunur.

**Örnek (temsili):** Bir meyve suyu üreticisinin posası, hayvan yemi üreticisi için potansiyel girdi olabilir. Sistem kalite, miktar, uygunluk, mevzuat, mesafe ve kaynak kanıtını değerlendirilmek üzere sunar. Bu örnek pilot bölgede doğrulanmış bir firma ya da gerçekleşmiş işlem değildir.

**Gerçek pilot senaryosu yaklaşımı:** Fazla alüminyum levha/parça stoğu olan bir yat üreticisi ile aynı kalite ve ölçülere ihtiyaç duyan başka bir metal işleme firması, bu gereksinimler veride doğrulanırsa eşleştirilebilir.

Eşleşme yüzdesi varsa bu açıklanabilir bir sıralama skorudur, kesin uyumluluk veya istatistiksel olasılık değildir. Bilinmeyen kritik koşullar inceleme gerektirir; AI teknik veya hukuki onay vermez.

### 2. Genel AI asistanı

Kullanıcının uygulamayla konuşarak çalışmasına yardımcı olur:

| Örnek kullanıcı isteği | Asistanın planlanan davranışı |
| --- | --- |
| "Yakın çevremde 500 kg alüminyum arayan firma var mı?" | Yetkili firma/ilan/talep verilerini sorgular, uygun adayları ve eksik bilgileri gösterir. |
| "Elimde kalan malzeme için ilan oluştur." | Firma profilinden kullanılabilir bilgileri getirir, eksikleri sorar ve ilan taslağı sunar. |
| "Bu eşleşme neden önerildi?" | Kayıtlı eşleşme faktörlerini ve kanıtları açıklar. |
| "Bekleyen tekliflerimi ve teslimatlarımı özetle." | Kullanıcının yetkisi olan işlem verilerini okur. |
| "Bu hafta sevkiyatları birleştirebilir miyiz?" | Uygun zaman pencerelerini ve lojistik seçeneklerini inceleyen taslak öneri getirir. |
| "Bu işlemin çevresel etkisini göster." | Hesap modülünden doğrulanmış veya tahmini değerleri, kullanılan faktörleri ve belirsizliği alır. |

Asistan doğrudan SQL çalıştırmaz veya sınırsız sistem erişimine sahip olmaz. NestJS'te önceden tanımlanmış, yetkilendirilmiş araçlar/servisler üzerinden çalışır. İlan yayınlama, teklif gönderme, anlaşma ve taşıma gibi yazma işlemleri **önizleme ve kullanıcı onayı** gerektirir. Sesli kullanım, aynı güvenli işlem akışının farklı bir giriş/çıkış biçimidir.

### Kota ve güvenlik

- Gemini API anahtarı ve model seçimi yalnızca sunucuda, ortam değişkenleriyle yönetilir.
- İlk aşama için kurallı SQL/ilişki sorguları tercih edilir; her şirket değişiminde tüm ağı Gemini'ye göndermek yasaktır.
- Önbellek anahtarı, veri hash'i, prompt/model sürümü ve yetki kapsamını içerir. Aynı iş tekrar tekrar çalıştırılmaz.
- Planlanan toplam çağrı/gün bütçesi, kullanıcı limitleri, çıktı/input sınırı, eşzamanlılık ve mümkünse token muhasebesi; limit dolduğunda AI çağrısı yapılmadan temel fonksiyonlar sürer.
- AI çıktıları yapılandırılmış ve doğrulanmış taslaklardır. Kaynaklar ve aday ID'leri sistemde doğrulanır; eksik sayılar uydurulmaz.
- Kullanıcının yetkisi olmayan firma verileri modele gönderilmez. Harici sağlayıcıya özel işletme verisi gönderimi onay gerektirir.
- API anahtarı yoksa veya `GEMINI_ENABLED=false` ise canlı Gemini çağrısı yapılmaz. SİM V1 için [veri sözleşmesi ve kurulum](docs/decisions/0002-research-sim.md) belgesine bakın.

Ayrıntılar: [AI eşleştirme planı](docs/architecture/ai-matching.md).

## İşlem yaşam döngüsü

```mermaid
flowchart LR
  A["Firma kaydı"] --> B["Profil / kaynak / ihtiyaç"]
  B --> C["Pazaryeri veya AI önerisi"]
  C --> D["Görüşme ve teklif"]
  D --> E["Tarafların onayı"]
  E --> F["Taşıma / teslim planı"]
  F --> G["Teslim kanıtı"]
  G --> H["Gerçekleşen etki ve geri bildirim"]
```

Lojistik için platform kendi filosuyla başlamak zorunda değildir. Var olan saha ekipmanı ve uygun taşıyıcılar tercih edilir. Taşıyıcının yetkisi, yükün hukuki niteliği, serbest bölge prosedürleri ve gerekli belgeler ilgili taraflarca doğrulanmalıdır. SanayiHub resmi otorite veya taşıyıcı değildir. V1'de tahsilat/emanet ödeme tutulması kapsam dışıdır.

## Şirket verileri

Ekip araştırması uygulamadan bağımsız olarak toplanır. Pilot firma listesi ve şirket verileri için [veri sözleşmesi](data/README.md) kullanılır.

| Veri ailesi | Örnek alanlar |
| --- | --- |
| Firma ve tesis | Ticari ad, faaliyet alanı, sektör/NACE, konum, web sitesi |
| Üretim | Ürün, proses, girdi, çıktı, üretim kapasitesi, makine ve ekipman |
| Kaynak | Malzeme cinsi, kalite, miktar, birim, zaman aralığı, sınıflandırma |
| Enerji ve çevre | Elektrik kWh, pik kW, doğal gaz, su, Scope 1/2/3 tCO₂e |
| Kanıt | Kaynak bağlantısı, erişim tarihi, sayfa/alıntı, dönem, tesis veya grup kapsamı, doğrulama durumu |
| Veri kontrolü | Görünürlük, belirsizlik, ölçülen/raporlanan/tahmini değer, gözden geçirme |

```text
data/
├── research/     # Ekip tarafından eklenen orijinal araştırma + kaynaklar
├── normalized/   # Gözden geçirilmiş, standartlaştırılmış kayıtlar
└── demo/         # Açıkça temsili veriler
```

Bilinmeyen değer `null` olarak kalır, sıfır değildir. Grup emisyonu, fabrika emisyonu ve ürün yaşam döngüsü emisyonu aynı veri olarak kullanılmaz. Şirket verisi halka açık olsa bile kaynak ve kullanım koşulları kontrol edilir. Üretim ve enerji gibi özel veriler varsayılan olarak kısıtlıdır.

Etki hesapları için dönem, kapsam, birim, referans senaryo ve emisyon faktörünün kaynağı/sürümü gereklidir. Bir malzemenin devredilmesi otomatik olarak belirli miktarda karbon tasarrufu anlamına gelmez; taşıma ve alternatif kullanım da hesaba katılır.

## Teknik mimari

ETIC yaklaşımını temel alan **modüler monolit, web-first ve API-first** mimari. Tek bir PostgreSQL veri kaynağı ve bağımsız NestJS REST API üzerinde ilerlenir.

```mermaid
flowchart TB
  subgraph Clients["İstemci uygulamaları"]
    WEB["Next.js Web"]
    MOBILE["React Native / Expo SDK 58"]
  end
  WEB --> API["NestJS REST API /api/v1"]
  MOBILE -.-> API
  subgraph Backend["Modüler monolit — plan"]
    API --> ID["Kimlik / firma / yetki"]
    API --> RES["Kaynak / ihtiyaç / teklifler"]
    API --> SYM["Simbiyoz motoru"]
    API --> ASSIST["Genel AI asistanı"]
    API --> LOG["Lojistik / etki / yönetim"]
    ASSIST --> TOOLS["Yetkili iş servisleri"]
    SYM --> DB[("PostgreSQL + Prisma")]
    ID --> DB
    RES --> DB
    LOG --> DB
    TOOLS --> DB
    SYM --> G["Gemini sağlayıcı / kota politikası"]
    ASSIST --> G
  end
  G --> GEMINI["Google Gemini API"]
  RESEARCH["Kaynaklı araştırma verisi"] --> IMPORT["Doğrulama / import"]
  IMPORT --> DB
```

| Katman | Teknoloji |
| --- | --- |
| Web | Next.js App Router, React, Tailwind CSS |
| Mobil | React Native + Expo Router, SDK 58, ortak REST API ve SecureStore |
| API | NestJS, TypeScript, REST, Swagger/OpenAPI |
| Veri | PostgreSQL 17, Prisma ORM, pgvector uyumlu image |
| AI | Google Gemini, sunucu taraflı sağlayıcı adaptörü (plan) |
| Repo ve altyapı | pnpm Workspace, Docker Compose |
| Kalite | ESLint, TypeScript, Prettier, testler, GitHub Actions |

### Planlanan API modül sınırları

```text
identity / organizations / zones / company-profiles
research-import / material-catalog / listings / symbiosis
assistant / offers / logistics / impact / notifications / admin
energy / shared-capacity
```

Her modül kendi controller, application service, DTO ve veri erişiminin sorumluluğunu açıkça belirler. PostgreSQL ilişkileriyle bilgi grafı başlanır; ayrı bir Neo4j servisi gerekip gerekmediği ölçümle belirlenir. Redis, mesaj kuyruğu, arama motoru veya mikroservisler ihtiyaç doğmadan eklenmez.

### Repository

```text
SanayiHub/
├── apps/
│   ├── web/            # Next.js
│   ├── api/            # NestJS
│   └── mobile/         # Expo SDK 58
├── packages/           # Ortak sözleşmeler / istemciler
├── prisma/             # Şema ve migration
├── data/               # Araştırma, işlenmiş ve demo veriler
├── docs/
│   ├── architecture/
│   ├── decisions/
│   ├── plans/
│   └── security/
├── skills/             # Projeye özel geliştirme talimatları
├── .github/workflows/  # CI
├── AGENTS.md
├── docker-compose.yml
├── package.json
└── pnpm-workspace.yaml
```

## Geliştirme yol haritası

| Sıra | Teslimat | Durum |
| --- | --- | --- |
| P0 | Repo, pnpm, API/web iskeleti, Prisma/Compose, CI ve skill'ler | Temel kuruldu |
| P1 | Veri inceleme/import, kimlik, firma yönetimi ve onboarding | Web V1 çalışıyor |
| P2 | Kaynak pazaryeri, talep, bilgi grafı, Kaan'ın eşleştirme motoru | Web V1 çalışıyor |
| P3 | Teklif, görüşme, lojistik ve etki hesaplama | Web V1 çalışıyor |
| P4 | Dashboard, harita/ağ, genel AI asistanı, web tasarımı, güvenlik ve demo | Web V1 çalışıyor; güvenlik eksikleri HANDOFF'ta |
| P5 | Expo mobil ve sesli asistan | Ortak API bağlı, fiziksel cihaz doğrulaması açık |
| P6 | Enerji analizi ve kapasite paylaşımı (çalışıyor); ortak satın alma, ısı/su simbiyozu | Kısmen |

Güncel durum ve sonraki adım: [HANDOFF](docs/plans/HANDOFF.md).

## Kurulum

Önerilen ortam: Node.js 24, pnpm 10.30.3 ve Docker Compose.

```bash
git clone git@github.com:Dr-Kozmik/SanayiHub.git
cd SanayiHub

cp .env.example .env
corepack enable
pnpm install --frozen-lockfile

# Demo girişini açmak için .env içinde DEMO_LOGIN_ENABLED=true yapın (yalnız yerel/sunum)
pnpm setup:demo                  # PostgreSQL + migration + geniş sentetik katalog (yinelenebilir)
# Mevcut demo veritabanını zenginleştirmek için:
pnpm --filter @sanayihub/api seed:catalog # 24 ek DEMO ilanı, gerçek firma kayıtlarını değiştirmez
pnpm import:research             # araştırma CSV kontrolü; veritabanına yazmaz
pnpm import:research --apply     # Antalya OSB kayıtlarını RESEARCH kökeniyle aktarır

pnpm dev
```

Tarayıcıda `http://localhost:3000` adresini açın. Oturum çerezi için web ve API aynı ana bilgisayar adını kullanmalıdır. Örnek mod sentetik kayıtları içerir. Gerçek mod kaynaklı binaları, temsili mod araştırma firmalarının yaklaşık yerleşimini gösterir.

SİM geçmişini ana ekrandan açın. “Bölgedeki potansiyel simbiyoz ilişkilerini haritada göster” komutuyla adayları, Firma Ağı → Simbiyoz ağı bölümünde iki tarafın kanıtlarını inceleyin. Model kapalıyken yerel araçlar çalışır. Ticari kayıt için ilgili formda açık kullanıcı işlemi gerekir.

Mevcut sunucuda kurulum yaparken veritabanı, web ve API portlarının diğer projelerle çakışmadığını kontrol edin. Üretimde örnek parolaları değiştirin, API ve veritabanı erişimini kısıtlayın.

| Servis | Geliştirme adresi |
| --- | --- |
| Web | http://localhost:3000 |
| Backend | http://localhost:4000 |
| OpenAPI / Swagger | http://localhost:4000/api/docs (geliştirme) |
| API liveness | http://localhost:4000/health/live |
| API readiness | http://localhost:4000/health/ready |
| PostgreSQL | 127.0.0.1:5432 |

Veritabanı hazır olmadığında readiness 503 döner. Sunucuya üretim kurulumu: [deployment guide](docs/architecture/deployment.md).

### Ortam değişkenleri

```dotenv
POSTGRES_DB=sanayihub
POSTGRES_USER=sanayihub
POSTGRES_PASSWORD=<local-development-password>
POSTGRES_PORT=5432
DATABASE_URL=<postgresql-connection-url>
PORT=4000
CORS_ORIGINS=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1

GEMINI_ENABLED=false
GEMINI_API_KEY=
GEMINI_MODEL=
GEMINI_DAILY_CALL_LIMIT=50
GEMINI_MAX_OUTPUT_TOKENS=1024
GEMINI_MAX_INPUT_CHARS=12000
```

Gerçek değerler yalnızca yerel `.env` veya sunucu secret yönetiminde tutulur. Gemini yalnız `GEMINI_ENABLED=true`, anahtar ve model birlikte tanımlıysa ve kural tabanlı asistan isteği anlayamadıysa çağrılır; kapalıyken bütün akışlar çalışır. Canlı sağlayıcıyla henüz denenmemiştir.

### Kalite kontrolleri

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration   # ayrı sanayihub_test veritabanını kullanır
pnpm build
pnpm prisma:validate
```

Tarayıcı duman testi (`pnpm --filter @sanayihub/web test:ui`) kayıt oluşturur; API'yi adı `_test` ile biten bir veritabanına bağlayarak çalıştırın.

V1.1 yerel doğrulama sonuçları HANDOFF dosyasındadır. Bu sürüm VPS üzerinde denenmedi.

## Geliştirici ve AI ajan çalışma düzeni

İşe başlamadan [AGENTS.md](AGENTS.md) ve [current-sprint](docs/plans/current-sprint.md) okunur; sadece görevle ilişkili skill ve dosyalar bağlama alınır. Tüm araştırma klasörünü ya da lockfile'ı modele yüklemeyin.

| Skill | Amaç |
| --- | --- |
| [implement-api-endpoint](skills/implement-api-endpoint/SKILL.md) | Yetkili, test edilebilir API |
| [implement-frontend-feature](skills/implement-frontend-feature/SKILL.md) | UI, API entegrasyonu, responsive tasarım |
| [change-database-schema](skills/change-database-schema/SKILL.md) | Prisma ve güvenli migration |
| [review-commerce-security](skills/review-commerce-security/SKILL.md) | Tenant izolasyonu, teklif ve işlem güvenliği |
| [ai-gemini-budget](skills/ai-gemini-budget/SKILL.md) | AI sağlayıcısı, önbellek ve kota |
| [industrial-symbiosis](skills/industrial-symbiosis/SKILL.md) | Bilgi grafı ve açıklanabilir eşleştirme |
| [research-data-ingestion](skills/research-data-ingestion/SKILL.md) | Kaynaklı veri içe aktarma |
| [logistics-coordination](skills/logistics-coordination/SKILL.md) | Taşıma planı ve teslim durumu |
| [energy-carbon-analysis](skills/energy-carbon-analysis/SKILL.md) | Enerji/emisyon verisi ve güvenilir hesap |
| [expo-mobile](skills/expo-mobile/SKILL.md) | Mobil geliştirme |
| [deploy-vps](skills/deploy-vps/SKILL.md) | VPS ve dağıtım |
| [low-quota-workflow](skills/low-quota-workflow/SKILL.md) | Küçük görevler, az token, doğrulama ve handoff |

## Dokümantasyon

- [Ürün planı](docs/plans/product.md)
- [Teknik mimari](docs/architecture/overview.md)
- [Gemini ve bilgi grafı](docs/architecture/ai-matching.md)
- [Veri sözleşmesi](data/README.md)
- [Güvenlik ve veri ayrımı](docs/security/baseline.md)
- [Sunucu dağıtımı](docs/architecture/deployment.md)
- [Roadmap](docs/plans/roadmap.md)
- [Aktif sprint](docs/plans/current-sprint.md)
- [Skill kataloğu](skills/README.md)

---

<div align="center">

**SİMBİO₂ — kaynağın, ihtiyacın ve iş birliğinin aynı endüstriyel ağda buluşması.**

</div>
