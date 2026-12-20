# Tanıtım sayfası devralma notu

20 Aralık 2026 · `feat/landing-page`. Yeni npm paketi yok; three.js ve mevcut bina üreteci kullanılır.

## Adresler
- `/` tanıtım, `/login`, `/register`, `/app/*` uygulama (`robots: noindex`). Eski adresler `next.config.ts` içinde sorgularıyla yönlenir (307).
- API bildirim bağlantıları hâlâ `/pazar/...` biçiminde saklanır; web `/app` önekini `app/app/mesajlar` içinde ekler. Yeni uygulama bağlantıları `/app/...` yazılmalı.
- `deploy/compose.production.yml` sağlık kontrolü `/login` adresine bakar. `/giris` 307 döndürdüğü için sunucudaki eski kopyalar da güncellenmeli.

## Dosyalar
- `app/page.tsx`, `app/landing.css`: bölümler ve biçim; kurallar `.lp` altında kalır.
- `components/landing/*`: menü, hikâye, SİM denemesi, modül turu, bilgi grafı, enerji grafiği.
- `lib/landing/story.ts`: kamera ve sahne ağırlıkları (testli). `scene.ts`: three.js sahnesi. `controller.ts`: tek tuvali hikâye ile deneme arasında taşır, görünmezken durur, yavaşsa çözünürlüğü düşürür, en sonda görsellere geçer. `?3d` bu son geçişi kapatır.
- `lib/landing/content.ts`: kurgusal roller, sabit deneme yanıtları, SSS. Yapay zekâ çağrısı yok.
- `lib/landing/research.ts`: sayıları derlemede `data/*.csv` içinden okur. Docker'da CSV'ler yalnız derleme adımına bağlanır.
- `scripts/build-landing.py` (shapely): `public/landing/scene.json` ve `zone.svg`. Uydurma `fill` binaları ve kaynaklı konumu olan dört firmanın binası kullanılmaz.
- `public/landing/app-*.webp`: demo veriyle gerçek ekran görüntüleri; arayüz değişince yenilenmeli. `poster-*.webp`: 3D açılmadığında gösterilir.

## Doğruluk sınırları
- Tesis rolleri, bağlantılar, enerji sınıfları, fiyat farkı ve katsayı kurgudur ve sayfada böyle yazar. Kamyon rotası OSM yol ağında hesaplanır; trafik ve tek yön yok.
- Araştırma sayıları müşteri veya işlem sayısı diye sunulmaz. Gerçek firma adı kullanılmaz.
- Sunum bölümleri (20 Aralık 2026, `feat/landing-sunum`): 3D hikâyenin kamera ve animasyon kodu main ile aynı; yalnız paragraf metinleri sadeleştirildi. Bilgi grafı bölümü kaldırıldı; menüdeki "Nasıl Çalışır?" `#nasil-calisir` (veriden çözüme) bölümüne gider. `#ihtiyac` araştırma verisinden dört bulgu ve verinin sınırını, `#rakipler` Kalundborg, NISP, EME, Materials Marketplace, İZKA, BEBKA ve SİMBİO₂ karşılaştırmasını (kamuya açık kaynaklar, Aralık 2026; sayısal kıyas yok), `#surdurulebilirlik` öngörülen → teslim onayı → gerçekleşen etki adımlarını, `#fiyatlandirma` abonelik gelir modelini (paket ve fiyat demo ve ilk gerçek veriden sonra), `#is-modeli` tutarsız maliyet kalemlerini anlatır. Sayılar `research.ts` içinde CSV dosyalarından derlemede hesaplanır.
- Sunum taslağı etiketleri: 3D hikâyeden sonra 01 Takım Tanıtımı (`#takim`), 02 Proje Tanıtımı (sorun, çıkış noktası, pilot, veriden çözüme), 03 Fonksiyonlar (platform, SİM), 04 Yenilikler (rakip analizi), 05 Kazanımlar (etki, üç taraf), 06 Fiyatlandırma Analizi (`#fiyatlandirma`), 07 İş Değerlemesi (`#is-modeli`, maliyet kalemleri). Etiketler `.lp-eyebrow` ile h2 içinde durur.

## Doğrulama
- `pnpm --filter @sanayihub/web test:landing`: 16 adım; 1920, 1440, 1024, 768, 390 px, menü, 3D etkileşim, SSS, deneme, SEO, yönlendirmeler, hareket azaltma, WebGL yok. CI `browser` işinde uygulama testinden önce koşar. `GPU=1` donanımda kare süresini de denetler.
- AMD Renoir tümleşik GPU, 1440×900: altı sahnede ortalama 16,7 ms. Gerçek telefon, Safari, Firefox ve ekran okuyucu denenmedi.

## Açık işler
- İletişim adresi yok: `NEXT_PUBLIC_CONTACT_EMAIL` derlemede verilirse iletişim düğmeleri çıkar (Dockerfile'a ayrıca build arg eklenmeli).
- Gizlilik politikası ve kullanım koşulları metni yok; bağlantıları bilerek konmadı. Paket ve fiyat demo sonrasına bırakıldı.
- Kanonik adres `NEXT_PUBLIC_SITE_URL`; Docker'da `PUBLIC_ORIGIN` değerini alır.
