# Agent handoff — canonical continuation state

Last update: 2026-12-20. Branch: `feat/sanayihub-web` (son commit için `git log`; bu dosyadaki SHA'ya güvenmeyin).

## Çalışan
- API (`apps/api/src`): `auth` (scrypt, HttpOnly çerez, sunucu oturumu), `directory`, `market`, `matching` (`engine.ts` = Kaan'ın deterministik motoru), `deals`, `logistics`, `energy`, `capacity` (V2: saat rezervasyonu; çakışma DB EXCLUDE kısıtıyla engellenir), `assistant` (kural tabanlı niyet + isteğe bağlı Gemini), `admin`. OpenAPI: `/api/docs`.
- Web (`apps/web`): ana panel + komut çubuğu, gerçek Antalya OSB yerleşimiyle low-poly 2D/3D harita (MapLibre + three.js, `docs/design/lowpoly.md`), firma ağı, pazar, operasyonlar, analitik, mesajlar, ayarlar, yönetim.
- Veri: Kaan'ın `codex/antalya-osb-arastirma-verileri` dalı merge edildi, CSV'ler değiştirilmedi; o dalın sildiği `data/**/README.md` geri getirildi. 454 firma / 408 malzeme / 2142 akış / 634 aday ilişki, `antalya-osb` bölgesine RESEARCH etiketiyle aktarılır. Sentetik DEMO firmaları da bu bölgede, OSM'de binası olmayan parsellerde durur. Eski yerel veritabanında boş kalan ASBAŞ bölgesi seçicide gizlenir.

## Doğrulama (2026-12-20, yerel)
- lint, typecheck, build: geçti. Birim 19/19, entegrasyon 14/14 (gerçek PostgreSQL).
- Tarayıcı duman testi 13/13 (Chromium + SwiftShader; 1440×900, 390×844, WebGL kapalı, dış ağ isteği yok).
- Low-poly harita: 1440×900, AMD Renoir tümleşik GPU, animasyon açık; boşta 60 fps, döndürürken 45 fps.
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
1. PR'ı inceleyip `main`e alın.
2. Firma sahiplenme + ekip daveti (`auth`, `admin`; skill: `implement-api-endpoint`).
3. Kalan V2: ortak satın alma, ardından ısı/su önerisi. `capacity` modülündeki deseni izleyin, yeni migration.
Expo, web onayı verilmeden başlamaz.

Her dilimden sonra bu dosyayı güncelleyin; anahtar veya parola yazmayın.
