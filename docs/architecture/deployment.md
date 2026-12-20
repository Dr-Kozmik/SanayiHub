# VPS deployment
Server 2 production kurulumu 2026-12-20 tarihinde yapıldı: https://sanayi.koraycalap.com, ortak web/mobil API https://sanayi.koraycalap.com/api/v1. Ayrıntılı işletim ve rollback raporu sunucuda `/opt/sanayihub/DEPLOYMENT.md`; parolalar bu belgeye veya repoya eklenmez. Use Node 24 LTS/pnpm same as CI; no secrets in git.

## Mevcut production düzeni
- `/opt/sanayihub/releases/<sha>` altında ayrı, önceden doğrulanmış release; `current` aktif release'e bağlanır. Compose dosyası `/opt/sanayihub/compose.production.yml`, proje adı `sanayihub-production`.
- `postgres`, `api`, `web` servisleri Docker `unless-stopped` politikasıyla yönetilir. PostgreSQL 55432, API 14000, web 13000 yalnız loopback üzerinde; mevcut Traefik HTTPS ve `/api/v1` yönlendirmesini sağlar. Paylaşılan ağda DB için benzersiz container adı kullanılır.
- Ortam `/opt/sanayihub/shared/production.env`, izin 600. `DEMO_LOGIN_ENABLED=false`, `GEMINI_ENABLED=false`; mobilde `EXPO_PUBLIC_API_URL=https://sanayi.koraycalap.com/api/v1`. Expo production sunucusunda çalıştırılmaz.
- Güncellemede önce frozen install, validate/generate, lint/typecheck/test ve production build; ardından yedek, migration incelemesi, gerekiyorsa migrate deploy ve aktif release değişimi. DB uyumsuz migration için uygulama rollback'i tek başına yeterli değildir.
- Günlük yedek `sanayihub-backup.timer`; `/opt/sanayihub/backups` altında. İzole PostgreSQL restore testi ve API/web kontrollü restart doğrulandı; host reboot testi yapılmadı.

## Yeni bir VPS için genel adımlar
1. Clone private repo using your existing SSH/deploy credential; no token in URL. Copy .env.example to .env, chmod 600. Set strong DB password (URL-encode in DATABASE_URL) and exact CORS URL. Choose isolated port/volume if server already has ETIC services.
2. docker compose up -d postgres; wait for health. Keep PostgreSQL on loopback. Install frozen deps, generate Prisma, apply reviewed migrations. Run CI commands first.
3. For smoke testing, run pnpm dev only on trusted local network/tunnel. For production, build then manage apps/api and apps/web start scripts through systemd/container supervisor, bind through firewall + HTTPS reverse proxy (for example existing Nginx/Caddy); expose only proxy. API port 4000 web 3000 defaults; use separate port overrides if existing apps conflict. Ensure NEXT_PUBLIC_API_URL is set at build when client API code is added. NODE_ENV=production, TLS and secrets; Swagger disabled in production.
4. Configure PostgreSQL backups, restore test, health/live and health/ready, process logs and rollback. Do not run migration reset or compose down -v. Production launch requires auth/tenant/security review; this is only bootstrap.
5. GEMINI_ENABLED=false until model/key approval and budget service implemented. Add paid API project key only in server secrets.
