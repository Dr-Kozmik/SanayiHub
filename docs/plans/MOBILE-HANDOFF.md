## V1.1 · 20 Aralık 2026

Expo SDK 58 istemcisi aynı NestJS API’sini kullanır. `/auth/mobile/login` artık isteğe bağlı `code` kabul ediyor. MFA etkinse parola ve kod birlikte tekrar girilir. Kod ve parola diske yazılmaz. SecureStore oturumu sunucu adresine bağlıdır. Normal bir 401 oturumu temizler. Demo yalnız cihazda çalışır.

`apps/mobile` içinde lint, typecheck ve 9 test geçti. API entegrasyon testlerinin ardından `node --import tsx e2e/contract.mjs` komutu yerel test DB’si ve geçici NestJS sunucusunda giriş, firma, ilan, teklif listesi, bildirim, enerji, lojistik, etki, çok turlu SİM ve logout sonrası 401 doğruladı. Bu koşuda emülatör, fiziksel cihaz ve mikrofon kullanılmadı. Cihazda giriş için geçerli HTTPS API adresi gerekir.

# SİMBİYOZ • 2026-12-20 • feat/sanayihub-mobile
Base origin/main f2ef401. Checkpoints M0–M5 are git subjects. Check HEAD and remote with git log -1 and git status -sb. Only apps/mobile, this log and mobile lock delta owned here.

Backend request for web owner (43de159). Please add dedicated POST /api/v1/auth/mobile/login with email/password returning opaque token and expiresAt, same validation, throttling and hashed session as web. Keep web HttpOnly unchanged. Verify Bearer GET /auth/me, POST /auth/logout revocation, expiry, invalid credentials and cross-tenant denial. No native login call until confirmed. Localhost:4000/api/docs-json unreachable. Contracts reviewed from Nest Swagger decorators, Zod and services.

## M0 • Bootstrap isolated Expo Router client
SDK 54, strict TS, API base guard and LAN instructions. pnpm 10 frozen offline install, expo install --check, tsc, ESLint, 1 test and localhost Metro status passed. Existing lock entries retained. Simulator UI pending. Next M1.

## M1 • Add native home, navigation and session gate
M0 pushed. SVG home, safe areas, opt-in in-memory demo, scoped SecureStore read/delete and Bearer transport. No token issuance or persistence until approved contract. Typecheck/lint/test passed. Next directory and drafts.

## M2 • Connect catalog, company profiles and private listing drafts
M1 pushed. /companies, /listings, detail, /materials and unpublished POST /listings mapped from source. Search, validation, confirmation and session-local demo. tsc/lint and 3 tests pass. No live CRUD. Next assistant/network.

## M3 • Add structured chat, optional on-device speech and match map
M2 pushed. Web ref 464a7dc, unchanged API. POST /assistant/query, GET /matches and /zones/:id/map from source. Local deterministic example, editable transcript before submission, no raw audio upload. Expo Go uses unavailable state. Native module requires development build, untested. Lint, tsc, 3 tests pass. Next operations.

## M4 • Add offer threads, notifications, energy and logistics tracking
M3 pushed. Source-mapped /offers and detail/messages, /notifications and read, /energy/summary, /shipments, /impact. Offers read-only except messages. No commitments or shipment mutations. Typecheck, lint, four tests passed. Next runtime verification.

## M5 • Verify mobile bundles and transport boundaries, record device blockers
Pushed M0 c98a53b, M1 6604aeb, M2 380dd25, M3 2f3f5bd, M4 037f9ba. M5 is this commit on feat/sanayihub-mobile. Final API review ec20ab7. Swagger localhost:4000/api/docs-json still offline. EXPO_PUBLIC_API_URL includes /api/v1. No real API flow verified. Backend coordination request above is still open. After approval wire token persistence with expiry in SecureStore, then test sign-in, read, draft creation, revocation and tenant isolation on a test server. No provider calls made.

Frozen filtered pnpm install, npm run typecheck, npm run lint, npm test (7/7), Expo iOS/Android Hermes exports and git diff --check passed. Mock HTTP tests cover Bearer-only calls, expiry callback, 403/404/429, bad payload and offline. Demo includes two comparison candidates. Speech transcript stays out of route params. See apps/mobile/README.md for manual smoke steps.

M5 partial. No Android device attached. iPhone 17 Pro simulator has Expo Go 56, project SDK 54. iPhone 17e simulator booted without Expo Go, insufficient disk headroom for another client/build. Both shut down. No app screen, screenshot, mic, location plot or layout verified on device. Test narrow and wide screens, keyboard, back and denied mic on compatible builds. Map is local relative coordinates, no basemap. No APK/IPA or deployment.

## SİM V1 · 2026-12-20
SDK 58 mobil kodu codex/research-relations dalına alındı. Önceki mobil giriş engeli bu dalda giderildi. POST /api/v1/auth/mobile/login e-posta ve parola ile aynı AuthService oturumunu oluşturur. Web girişinde HttpOnly akışı değişmedi. Mobilde HTTPS üzerinden giriş, SecureStore, süre sonu ve Bearer çıkışı kullanılır. AI ekranı tek konuşma boyunca conversationId taşır. Ses dökümü metin olarak onaylandıktan sonra aynı akıştan geçer. Gerçek telefonda test bekliyor. [SİM V1 kararı](../decisions/0002-research-sim.md).

## 2026-12-20 • Expo Go 58 phone update
Expo ~58.1.4, RN 0.88.2, React 19.3, TypeScript 6. Use Node 22.13+ on 22.x via apps/mobile/.nvmrc. From apps/mobile run nvm use then npx expo start --lan --clear on trusted Wi-Fi. No server started for this update. Physical device not tested. Local demo works without backend configuration by design. Native voice still needs a native build.
Verified frozen pnpm install, typecheck, lint and 7 tests. Current desktop npm install also passed Expo Doctor 20/20, expo install --check and Android/iOS export. Önceki native auth engeli SİM V1 endpoint’iyle giderildi; fiziksel cihaz testi bekliyor.

## 2026-12-20 · Mobil marka boyutu
SİMBİO₂ logosu üst çubukta 132→104, girişte 222→168 px küçültüldü; dar ekranlarda başlık alanı küçülebilir. Mobil lint ve typecheck geçti. Fiziksel cihaz görünümü bu değişiklik için doğrulanmadı.

## 2026-12-20 · Mobil marka geri alımı
Kullanıcı isteğiyle mobil SİMBİO₂ marka değişikliği geri alındı: SİMBİYOZ adı, girişte küre ve yazı, üst çubukta önceki ikon/başlık döndü. Mobil lint ve typecheck geçti. Web markası bu kapsamın dışındadır.
