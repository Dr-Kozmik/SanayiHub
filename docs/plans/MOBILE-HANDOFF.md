# SİMBİYOZ • 2026-12-20 • feat/sanayihub-mobile
Base origin/main f2ef401. Checkpoints M0–M5 are git subjects. Check HEAD and remote with git log -1 and git status -sb. Only apps/mobile, this log and mobile lock delta owned here.

Backend request for web owner (43de159). Please add dedicated POST /api/v1/auth/mobile/login with email/password returning opaque token and expiresAt, same validation, throttling and hashed session as web. Keep web HttpOnly unchanged. Verify Bearer GET /auth/me, POST /auth/logout revocation, expiry, invalid credentials and cross-tenant denial. No native login call until confirmed. Localhost:4000/api/docs-json unreachable. Contracts reviewed from Nest Swagger decorators, Zod and services.

## M0 • Bootstrap isolated Expo Router client
SDK 54, strict TS, API base guard and LAN instructions. pnpm 10 frozen offline install, expo install --check, tsc, ESLint, 1 test and localhost Metro status passed. Existing lock entries retained. Simulator UI pending. Next M1.

## M1 • Add native home, navigation and session gate
M0 pushed. SVG home, safe areas, opt-in in-memory demo, scoped SecureStore read/delete and Bearer transport. No token issuance or persistence until approved contract. Typecheck/lint/test passed. Next directory and drafts.
