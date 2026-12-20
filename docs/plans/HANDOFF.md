# Agent handoff — canonical continuation state

## V1.1 · feat/sanayihub-v1.1
- Taban f51f891. Harita V2 ve mobil SDK değişiklikleri bu tabanda birleşik. Son commit için `git log -1 --oneline`.
- W01–04 web ilk dilim. apps/web/app/(app) ana sayfa ve simbiyoz, components/assistant ve candidates, lib/api ve assistant. Konuşma sürümü, tek mesajlık izin, güvenli rotalar, iki yönlü kanıt ve aday listesi.
- Web typecheck, lint ve 7 unit testi geçti. İzole PostgreSQL üzerinde eski beş migration, araştırma dry-run ve iki aktarım başarılı. 454 firma, 408 malzeme, 2142 akış, 634 aday, 4 bina. CSV ve mobil npm kilidi yerel değişiklikleri korunuyor.
- API birleşimi 6704dd1. W02–07, W09–12 API ilk dilimleri (4032a60, 597c53b, 05a2c66). Accounts ve commerce migration izole v11_root ve test veritabanlarına uygulandı. Kapanan ilan eşleşmesinin paralel işlemde yeniden yazılması giderildi. pnpm test:integration ilk çalışmada 26/27, düzeltme sonrası 27/27.
- W05–12 web hesap, yönetim, ilan, bildirim ve sevkiyat ekranları 8174e1d ve be43d0e. W17 yerel Compose ve runbook 2715883. W13 aylık göstergeler ve 20261220113000_monthly_metrics. 28 API birim, 30 DB entegrasyon, web 7 ve mobil 8 test geçti. Web ve mobil lint ve typecheck geçti. İlk Chrome koşusu 17 senaryo geçti. Aylık form ve son erişim kapsamı değişiklikleri için tekrar koşulacak.
- 9372487 üyelik değişikliğinde konuşma izolasyonu ve 20261220114500_membership_scope. [CI geçti](https://github.com/Dr-Kozmik/SanayiHub/actions/runs/50581623211). W18 mobil MFA, 9 mobil test ve yerel HTTP DTO doğrulaması. W14–15 araştırma kapsamı, firma koordinatları ve bölgesel gizlilik. W08 Chrome ve ortak API koşuları CI’a eklendi.
- Sonraki adım son SHA için Chrome, birim ve DB sonuçlarını kaydetmek. Üretim ve canlı Gemini denenmedi.

## Önceki bütünleştirme
Last update: 2026-12-20. Web V2 ve mobil dalları main'e bütünleştirildi (son commit için `git log`; bu dosyadaki SHA'ya güvenmeyin).

## Main bütünleştirme doğrulaması (2026-12-20)
- Çakışmalar çözülürken main'deki mobil parola girişi, SecureStore ve SİM konuşma/taslak akışı korundu. Bağımlılık manifestleri değişmedi; main lockfile'ı frozen install ile doğrulandı.
- Tüm workspace lint/typecheck; API 26, web 5 ve mobil 8 birim testi; ayrı geçici PostgreSQL üzerinde 19 entegrasyon testi ve Next.js production build geçti. Production verisine test/demo kaydı yazılmadı.
- Expo bağımlılık uyum kontrolü ve Android/iOS Hermes bundle export geçti; APK/IPA veya fiziksel cihaz testi yapılmadı.
- Server 2 işletim düzeni: [deployment.md](../architecture/deployment.md). Fiziksel mobil cihaz ve host reboot testleri bu bütünleştirmenin kapsamında değil.

## Çalışan
- API (`apps/api/src`): `auth` (scrypt, HttpOnly çerez, sunucu oturumu), `directory`, `market`, `matching` (`engine.ts` = Kaan'ın deterministik motoru), `deals`, `logistics`, `energy`, `capacity` (V2: saat rezervasyonu; çakışma DB EXCLUDE kısıtıyla engellenir), `assistant` (kural tabanlı niyet + isteğe bağlı Gemini), `admin`. OpenAPI: `/api/docs`.
- Web (`apps/web`): ana panel + komut çubuğu, gerçek Antalya OSB yerleşimiyle low-poly 2D/3D harita; Gerçek / Temsili / Örnek modları (MapLibre + three.js, `docs/design/lowpoly.md`), firma ağı, pazar, operasyonlar, analitik, mesajlar, ayarlar, yönetim.
- Veri: Kaan'ın `codex/antalya-osb-arastirma-verileri` dalı merge edildi, CSV'ler değiştirilmedi; o dalın sildiği `data/**/README.md` geri getirildi. 454 firma / 408 malzeme / 2142 akış / 634 aday ilişki, `antalya-osb` bölgesine RESEARCH etiketiyle aktarılır. Sentetik DEMO firmaları da bu bölgede, OSM'de binası olmayan parsellerde durur. Eski yerel veritabanında boş kalan ASBAŞ bölgesi seçicide gizlenir.

## Doğrulama (2026-12-20, yerel)
- lint, typecheck, build: geçti. Birim API 21/21, web 5/5, entegrasyon 14/14 (gerçek PostgreSQL).
- Tarayıcı duman testi 15/15 (Chromium + SwiftShader; 1440×900, 390×844, WebGL kapalı, dış ağ isteği yok).
- Low-poly harita: 1440×900, AMD Renoir tümleşik GPU; döndürürken yakında ve tüm bölgede 60 fps (96 ve 201 çizim çağrısı).
- Çalıştırılmadı: gerçek telefonda 3D performansı, canlı Gemini, gerçek mikrofon, VPS, Safari/Firefox, ekran okuyucu.

## Yerel durum
- Compose `postgres` 127.0.0.1:5432. `sanayihub` (demo + araştırma), `sanayihub_test`, `sanayihub_ui_test`.

## Bilinen eksikler / riskler
- E-posta doğrulama, parola sıfırlama, yönetici MFA yok; giriş sınırlayıcı bellek içi (tek süreç). Üretimden önce gerekli.
- Araştırma firmalarını sahiplenme akışı ve ekip üyesi daveti yok. 454 araştırma firmasından yalnız 4'ünün bina konumu kaynaklı; gerçek ASBAŞ firma verisi yok.
- Araştırmanın %70 kadarı teknik çıkarım; aday ilişkiler ilan eşleşmesine dönüştürülmez, yalnız "aday" olarak gösterilir.
- Emisyon katsayıları ve taşıyıcı tarifeleri sentetik; onaylı kaynak gerekli. Taşıma emisyonu hesaba katılmaz.
- İlana fotoğraf/belge yükleme yok. Teslim kanıtı yalnız metin notu. Mesafeler kuş uçuşu.
- Asistan çok turlu bağlam tutmaz; önceki sorgular yalnız oturumda listelenir.

## Sonraki adım
1. Harita V2 main'e alındı; kalan web işleri için [V1.1-REMAINING.md](V1.1-REMAINING.md).
2. Firma sahiplenme + ekip daveti (`auth`, `admin`; skill: `implement-api-endpoint`).
3. Kalan V2: ortak satın alma, ardından ısı/su önerisi. `capacity` modülündeki deseni izleyin, yeni migration.
Expo, web onayı verilmeden başlamaz.

Her dilimden sonra bu dosyayı güncelleyin; anahtar veya parola yazmayın.
