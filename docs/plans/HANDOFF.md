# SİMBİYOZ V1.1 devralma notu

**Adres değişikliği:** `/` artık tanıtım sayfası. Uygulama `/app/*`, giriş `/login`, kayıt `/register`. Dosyalar `apps/web/app/app/`; aşağıdaki `app/(app)` yolları eski konumdur. Ayrıntı: [LANDING-HANDOFF.md](LANDING-HANDOFF.md).

20 Aralık 2026 · `feat/sanayihub-v1.1` · Taban `f51f891` · Son özellik commit’i `4d275d7`, belge kontrol noktası `84a86b0`. Son W17 değişikliği adres paketleme ve yalıtılmış CI provası. Belge commit’i dahil en güncel SHA için `git log -1 --oneline`. Bu çalışma main'e birleştirilmedi ve canlıya çıkarılmadı. [W01–W20](V1.1-REMAINING.md) ve [API / kurulum](../architecture/v1.1.md) güncel başvuru noktalarıdır.

## Birleşen çalışmalar

| İş | Commit’ler ve başlıca dosyalar | Sonuç ve kalan sınır |
| --- | --- | --- |
| W01–04 | bca7905, 4032a60 · web ana sayfa, `components/assistant.tsx`, `components/candidates.tsx`, `app/(app)/simbiyoz`, API `assistant/` ve `directory/opportunities.ts` | Harita V2 ve SDK 58 zaten tabandaydı. SİM geçmişi, revizyon çakışması, tek mesaj izni, kartlar, taslaklar ve kanıtlar bağlı. Aktarım ve akış eşleşmeleri adaydır. Akışlı yanıt, fiziksel mikrofon ve canlı Gemini denenmedi. Harici sağlayıcıya otomatik ticari işlem yetkisi verilmez. |
| W05–07, W09 | 597c53b, 8174e1d, 9372487 · `auth/`, `account.itest.ts`, `membership.tsx`, `account-controls.tsx`, `private-files.tsx` | Sahiplenme, davet, görev, üyelik iptali, oturum ve MFA testleri geçti. Yerel posta dosyası ve PostgreSQL belge adaptörü geliştirme içindir. Üretim sağlayıcıları açık. |
| W10–12 | 05a2c66, 3582cea, be43d0e, ec489f6 · `market/`, `matching/`, `deals/`, `logistics/`, web pazar, mesajlar ve operasyonlar | Teklif, takas, bedelsiz devir, favori, okunma, bildirim tercihleri, yük, grup ve kanıt. Kapanan ilanı yeniden eşleştiren yarış satır kilidi ve sürüm kontrolüyle giderildi. Görüşmeler teklif kapsamlı. Gerçek ödeme veya taşıyıcı entegrasyonu yok. |
| W13–16 | 7a999dd, 4d275d7 · `energy/monthly.ts`, `components/monthly.tsx`, `admin.controller.ts`, analitik ve yönetim | Kaynak sınıfına göre aylık kayıt, rapor, yoğunluk, tahmin, izinli sektör kıyası, maliyet senaryosu ve araştırma kalitesi. Kaynaklı gerçek enerji seti ve doğrulanmış emisyon faktörleri bekleniyor. Düzeltme talepleri ve koordinat inceleme kuyruğu açık. |
| W08, W17–20 | 2715883, 4d275d7 · `deploy/`, `apps/web/e2e/smoke.mjs`, `apps/mobile/e2e/contract.mjs`, CI ve dokümanlar | Kapasite rezervasyonu korundu. Yeni V2 işine başlanmadı. Server 2 yerel hazırlığı yapıldı. [Mobil devralma](MOBILE-HANDOFF.md) ve [geri dönüş prosedürü](../architecture/deployment.md) ayrı tutulur. |

## Veritabanı ve doğrulama

- İzole PostgreSQL 17 üzerinde 9 migration güncel. Dört yeni migration sırasıyla accounts, commerce, monthly_metrics ve membership_scope. Uygulanmış commerce SQL’inin sonundaki boş satır checksum korumak için bırakıldı. Canlı veritabanına dokunulmadı.
- Araştırma dry-run ve iki tekrarlı aktarımda 0 hatalı satır, 454 firma, 408 malzeme, 2.142 akış ve 634 benzersiz aktarım kimliği. 194 ilişkide malzemeler, 317 ilişkide kanıt durumları farklı. 634 alıcı malzemesi ve aracı tesis alanı mevcut. Dört kaynaklı bina ve 15 olası mükerrer firma var. Antalya OSB ile ASBAŞ ayrı. Yerel CSV değişikliği ve `apps/mobile/package-lock.json` bu çalışmanın dışında tutuldu.
- `pnpm prisma:validate`, `pnpm prisma:generate`, `pnpm prisma:deploy` ve migration status başarılı. Web, API ve mobil lint/typecheck geçti. API 28, web 7, mobil 9 birim testi geçti. `pnpm test:integration` ilk birleşimde 26/27, düzeltme sonrası 27/27, yeni kapsamla 31/31. API ve Next.js production build başarılı.
- Chrome 1440×900 ve 390×844, gerçek WebGL ile 2D/3D ve WebGL’siz liste dahil 19 senaryo geçti. Kayıt, çıkış ve yeniden giriş, SİM devam/izin, çift taraflı kanıt, teklif, teslim, kapasite, sıfır tüketim ve yönetim test edildi. İlk kayıt testi iki e-posta alanını ayırt edemedi. Seçici giriş formuna daraltılarak tüm koşu tekrarlandı.
- Mobil gerçek HTTP sözleşme testi geçti. Emülatör veya cihaz açılmadı. Safari, Firefox, fiziksel telefon, mikrofon, canlı model ve harici e-posta test edilmedi. `node --test deploy/check.test.mjs` 3/3, Compose CLI konfigürasyonu dahil. Yerelde Docker daemon kapalı. Dört adres kaydının alan süzme ve geri okuma testi geçti. İmaj ve servis provası için GitHub Actions containers sonucunu kontrol edin. VPS, TLS, gerçek geri yükleme ve yeniden başlatma denenmedi.
- CI geçmişi [9372487](https://github.com/Dr-Kozmik/SanayiHub/actions/runs/50581623211) ve [4d275d7](https://github.com/Dr-Kozmik/SanayiHub/actions/runs/50582265191). 4d275d7 için check ve browser başarılı. GitHub tarayıcı işi kendi geçici DB’sinde 454 araştırma firmasını ve 634 adayı yükledi. Araştırma kontrolleri atlanmadı.

## Sonraki kesin görev

Önce W07 için `apps/api/src/auth/security.ts` içindeki yerel posta çıkışını üretim sağlayıcısı arayüzünden ayırın. Kodları loglamadan, sahte teslimat ve hata senaryolarıyla doğrulayın. Sağlayıcı ve gönderici kimliği yetkilendirilmeden gerçek e-posta göndermeyin. W09 özel nesne deposu ve zararlı yazılım taraması, ardından W14 düzeltme kuyruğu ve W17 izole prova açık. Üretime geçiş onayı yok.
