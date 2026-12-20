# SİMBİYOZ mobile — parallel implementation track

Explicitly authorized by Koray on 2026-12-20. This is an exception to the earlier web-first implementation schedule: **the separate mobile agent may develop in parallel**, but the web/backend agent continues its own work and owns the server. Do not start a separate backend.

## Entry and branch isolation

- Read AGENTS.md, then this file and docs/design/README.md (mobile design reference only). Read skills/expo-mobile/SKILL.md; use frontend and security skills as relevant. Root CLAUDE.md's web-first instruction still applies to the web agent; this explicit mobile assignment governs only the mobile agent.
- Work in a separate checkout/worktree on `feat/sanayihub-mobile`, based on current `origin/main`. Fetch first, resume if branch exists. Do not switch the other agent's worktree or merge/push main. If running in same parent repo, use a sibling Git worktree with a separate install (see prompt). Check dirty state first; never overwrite teammate changes.
- Own `apps/mobile/**`, `docs/plans/MOBILE-HANDOFF.md`. Root pnpm lockfile may need a minimal update for Expo dependencies: keep the mobile delta small; do **not** resolve a concurrent web lockfile conflict by dropping the other branch's packages. Integration owner regenerates combined lockfile after merging manifests. No root scripts or workspace config changes unless coordinated. No edits to apps/web, apps/api, prisma, research, shared HANDOFF or existing shared contracts without explicit coordination. Record requested backend changes in MOBILE-HANDOFF, not duplicate implementation.
- Backend branch `origin/feat/sanayihub-web` was inspected at `8d2d03c`. It already has auth, directory, market and matching controllers. Fetch and inspect updated branch/OpenAPI before coding an endpoint: `git show origin/feat/sanayihub-web:apps/api/src/.../controller.ts`. That ref is informational, not necessarily latest. Run against web agent's API via configurable URL when available, not your own DB.
- Checkpoint each slice with tests and push this feature branch when access permits. No production deployment, paid AI, force-push, or database resets.

## Exact visual reference — mobile

[05-mobile-reference.webp](../design/references/05-mobile-reference.webp) is the last generated mobile concept. Analyze all four views before coding. Original saved image is "SİMBİYOZ AI mobile ecosystem showcase.png"; this repo has a compressed WebP reference. It is design inspiration, not a live screenshot, not source data.

1. Home: white/cool-gray background, navy text, blue SİMBİYOZ, compact greeting and zone selector, central quiet network/AI motif, large text+voice input, two contextual quick actions, one relevant opportunity and compact module shortcuts. Fixed bottom tabs (Ana Sayfa, Keşfet, prominent centered assistant action, Mesajlar, Profil), safe-area aware.
2. AI conversation: user's message → short assistant response → structured cards (compare buyers, listing draft, source/evidence). Clear composer, permission/error/loading/cancel/follow-up. Do not generate arbitrary components from model text. Context-specific screen states. 
3. Voice mode: immersive dark navy full-screen listening surface with understated blue ring/wave, transcript, mute/cancel/send controls. Animate only real listening state; request mic only on tap, do not record silently. If speech recognition is unavailable, show unavailable and return to text. A transcript is reviewed before submission; no paid speech provider or raw audio upload by default.
4. Network view: tabs Eşleşmeler and Harita. Resource and source/target firms from API, status, reason, grade, quantity and unit, distance type and evidence; expandable list, comparison and map navigation. Show neutral unknown states and explicit demo. No fabricated company names/percentages from reference. Do not use image as the actual UI.

Implement original polished native components using Expo Router / React Native TypeScript, shared color tokens from web brief, safe areas, accessible buttons/tap targets, system/theme compatible status bar, keyboard avoidance, predictable back navigation. Keep UI clean like concept, not a desktop dashboard squeezed onto a phone. Avoid giant shadow/gradient cards. Use subtle animation, reduced motion. Test narrow and wide Android/iOS layouts where tools permit. Do not add many UI libraries; prefer Expo-supported packages verified against selected SDK and installed React. Realistic functional states: loading, empty, offline, error/retry, unauthorized, pending/confirmed. All actions must work or clearly say not yet available.

## One shared API — mobile is a client

Use TypeScript typed API adapter / service layer in apps/mobile. Server truth remains NestJS + Prisma/Postgres, prefix `/api/v1`, same database and role enforcement as web. Read Swagger (development `/api/docs`, check JSON route on running API) and relevant controller/DTO/response fixtures; do not guess DTOs, route names or status semantics. No SQL/Prisma, direct Gemini, API secrets or business-critical authorization/calculations in client. Do not copy web-only UI/Dom components. Reuse stable shared contracts if available; prefer local typed adapter and small response validators while shared package under web development; request a joint integration change if needed. Bound query and cache by current actor/company/zone; clear on sign-out.

### Existing route inventory on inspected web branch (recheck before use)

| Method/path relative to /api/v1 | Purpose |
| --- | --- |
| GET /auth/options | public zones + demo users if enabled |
| POST /auth/login | web login, returns {ok:true}, sets HttpOnly session cookie |
| POST /auth/demo | web demo login, opt-in only |
| POST /auth/register | company/user registration, web cookie |
| GET /auth/me | authenticated actor + company |
| POST /auth/logout | revoke existing session |
| GET /zones | allowed zones |
| GET /zones/:id/map | scope-filtered feature/map data |
| GET /zones/:id/sectors | sectors |
| GET /companies, GET /companies/:id | directory/detail |
| PATCH /companies/:id | authorized changes |
| POST /flows, DELETE /flows/:id | resource flow edits |
| GET /materials | material lookup |
| GET /listings, GET /listings/:id | marketplace list/detail |
| POST /listings, PATCH /listings/:id | create draft (publish false by default) and authorized update |
| GET /matches | query listingId/status/zoneId |
| POST /matches/:id/feedback | useful + optional reason |

Query shapes use Zod and strict validation; e.g. list pagination page/pageSize, IDs UUID, quantity string/number normalized by server. Listing create requires materialId, kind SUPPLY/NEED, title, quantity, unit; confirm controller for optional legal/grade/availability/price fields. No unrelated or unknown keys. 400 field errors, 401 sign-in, 403 restricted, 404 missing, 429 bounded retry; network errors distinct. Read actual implementation rather than assume all responses exist. API methods for assistant, offers, messages, logistics, energy, notifications are still subject to web agent's work and must be negotiated, not fabricated.

### Native auth coordination (blocking for real sign-in)

Existing web login sends a HttpOnly cookie and returns no token. Existing server AuthGuard accepts `Authorization: Bearer <opaque-session-token>`, but **there is no mobile token-issuing route in the inspected API**. A native app must not scrape HttpOnly cookies or invent a JWT/refresh flow. Request backend owner add explicitly native endpoint, proposed `POST /api/v1/auth/mobile/login` using same password validation, rate limits, hashed opaque server session/token and role checks; return token and expiresAt only on this dedicated endpoint after valid login. Use existing logout bearer revoke and GET /auth/me. Optional demo endpoint uses explicit opt-in and same restrictions, only if coordinated. Do not change existing web behavior to expose session secret. TLS in production, mobile secret stored in Expo SecureStore, never in AsyncStorage/logs/EXPO_PUBLIC env; on 401 clear session/cache and request sign-in. Current session duration observed 12h; no imaginary refresh endpoint. Test logout revoke, wrong token, expired token, tenant denial. Backend owner must decide contract and implement/test. Mobile agent documents request, implements adapter with clearly marked unavailable state plus opt-in local demo fixture until server ready. Native auth not "done" until real successful integration test.

### AI assistant contract coordination

Use current general AI server endpoint once built (confirm route and response schema with web owner, proposed POST /assistant/query). Send authorized scope and text; server resolves tools and verifies IDs. Proposed response shape `intent, view, summary, authorizedEntityIds, evidenceIds, missingFields, draft, nextActions` (see implementation.md). Map these into predefined native cards/screens. Keep cache scoped; no arbitrary executable actions. Provide on-screen confirm before actual listing/offer mutation via appropriate real endpoint. No direct Gemini calls. Demo fixtures explicit and deterministic, no fake "AI processed" wording. Verify all sensitive data/roles server-side.

## Connection setup

Set `EXPO_PUBLIC_API_URL` to configured API base including /api/v1 (no secret). On Android emulator local API may use http://10.0.2.2:4000/api/v1; iOS simulator may use localhost; physical phone uses server LAN IP or HTTPS staging domain, not phone's localhost. Ensure server exposes only intended test network with correct CORS/proxy configuration; use HTTPS in production. Do not hard-code user machine IP. Store example env only. When API is not reachable, show retry and honest explicit opt-in demo mode; do not silently substitute mocked data. Separate fixture adapter from HTTP adapter, same typed interfaces. Expo Go vs dev build: choose compatible packages; native speech or native map may require dev build, verify device/runtime support and document command, never claim Expo Go supports unsupported native modules. Start with accessible network/2D map/list view; native interactive map when supported, 3D native optional separately from web's 3D responsibility.

## Execution slices (mobile)

- [ ] M0: check refs, init Expo SDK compatible React Native + Expo Router, TypeScript strict, package @sanayihub/mobile, scripts dev/start/typecheck/lint/test as applicable, setup simulator/LAN API env, verify startup. Keep install isolated.
- [ ] M1: native theme, auth screen, app shell/tab navigation, home and design like 05-mobile-reference. Real/demo switch, actor-aware session store and auth adapter; document backend handshake.
- [ ] M2: API client, directory, company detail, listing/need list/detail, material lookup, account, create draft with validation. Local fixture only when labeled.
- [ ] M3: general AI chat, native voice screen with feature detection, structured results, matched list/comparison, map/list navigation and confirmations. Use existing matching endpoint and future assistant endpoint if ready. 
- [ ] M4: offers/messages/notifications/operations/energy and impact views as backend contracts become available; pending features shown honestly, no fake writes.
- [ ] M5: test on available emulator/device, run typecheck/lint/test; verify auth+read+create draft against actual backend when ready; report unverified device/network/voice/native map and pending API contracts. Push checkpoint, separate MOBILE-HANDOFF.md.

Goal: deliver a visually polished and usable parallel native version, sharing actual backend when available. Do not declare full integration while API auth or later modules are blocked. End with branch/commit, tests, screenshot/device notes and exact pending backend requests.
