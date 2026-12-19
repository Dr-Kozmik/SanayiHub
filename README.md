# SanayiHub · Simbiyoz

Antalya **Serbest Bölgesi (ASBAŞ)** pilotu için şirketler arası kaynak, kapasite ve iş birliği ağı. Antalya OSB ayrı bir bölgedir; kaynakları karıştırmayın.

Temel farklılaştırıcı: Kaan'ın fikri, şirket profillerinden kendiliğinden potansiyel endüstriyel simbiyoz bağlantıları keşfeden açıklanabilir eşleştirme motoru.

## Başlangıç

Node 24 LTS, pnpm 10.30.3, Docker Compose. Önce [AGENTS.md](AGENTS.md) ve [mevcut sprint](docs/plans/current-sprint.md).

```sh
cp .env.example .env
corepack enable
pnpm install --frozen-lockfile
docker compose up -d postgres
pnpm prisma:validate
pnpm prisma:generate
pnpm prisma:deploy
pnpm dev
```

Web http://localhost:3000, API http://localhost:4000/api/docs, liveness /health/live, readiness /health/ready. Veritabanı hazır değilse readiness 503. API portu ve web portu VPS'te ters proxy arkasında tutulur. Gemini varsayılan kapalıdır; canlı çağrı yapılmaz.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Belgeler

- [Ürün ve kararlar](docs/plans/product.md)
- [Mimari](docs/architecture/overview.md)
- [Gemini + bilgi grafı](docs/architecture/ai-matching.md)
- [Veri sözleşmesi](data/README.md)
- [Güvenlik](docs/security/baseline.md)
- [Sunucu](docs/architecture/deployment.md)
- [Roadmap](docs/plans/roadmap.md)
- [Skill kataloğu](skills/README.md)

Şu an sadece kurulum temeli: kimlik, marketplace, AI, lojistik, enerji gibi ürün işlevleri henüz geliştirilmedi. Mobil faz 2; Expo çalıştırılmıyor.
