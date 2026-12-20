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
