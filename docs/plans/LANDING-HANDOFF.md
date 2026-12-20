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

## Doğrulama
- `pnpm --filter @sanayihub/web test:landing`: 16 adım; 1920, 1440, 1024, 768, 390 px, menü, 3D etkileşim, SSS, deneme, SEO, yönlendirmeler, hareket azaltma, WebGL yok. CI `browser` işinde uygulama testinden önce koşar. `GPU=1` donanımda kare süresini de denetler.
- AMD Renoir tümleşik GPU, 1440×900: altı sahnede ortalama 16,7 ms. Gerçek telefon, Safari, Firefox ve ekran okuyucu denenmedi.

## Açık işler
- İletişim adresi yok: `NEXT_PUBLIC_CONTACT_EMAIL` derlemede verilirse iletişim düğmeleri çıkar (Dockerfile'a ayrıca build arg eklenmeli).
- Gizlilik politikası ve kullanım koşulları metni yok; bağlantıları bilerek konmadı. Fiyatlandırma belirsiz.
- Kanonik adres `NEXT_PUBLIC_SITE_URL`; Docker'da `PUBLIC_ORIGIN` değerini alır.
