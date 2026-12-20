# SİMBİYOZ • Expo SDK 54
From repo root use Node 20.20+ and pnpm 10.30.3. Run `pnpm install --filter @sanayihub/mobile`, then in apps/mobile copy .env.example to .env and run `pnpm start`. Use i for simulator, a for emulator or scan the QR with compatible Expo Go. For Android emulator replace localhost with 10.0.2.2. For a phone use a reachable trusted LAN host in development or HTTPS staging. Keep /api/v1. Production requires HTTPS. Never put credentials in public config.

## Verification
Run `npm run typecheck`, `npm run lint`, `npm test`, `npx expo install --check` and `npx expo export --platform all` here. Export produces iOS and Android JS bundles only. Use Expo Go for SDK 54 for the demo, without speech recognition. For native speech, run `npx expo run:ios` or `npx expo run:android` on a machine with the corresponding toolchain, sufficient disk space and a device supporting offline Turkish. Generated native directories stay local. Speech requires an explicit tap and a reviewed transcript. No raw audio transfer is implemented.

Select **Yerel demoyu aç** to explore the offline fixtures. Verify Pazar → create draft → Benim, Mesajlar → offer → send, notifications → mark read, AI → aluminum prompt → compare → map, and logout → fresh demo. Real login awaits the backend contract in MOBILE-HANDOFF.md. Never enter private data in a demo or an external-model prompt.
