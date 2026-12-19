# P0 — Kurulum
Scope only: workspace foundation, architecture decisions, skills, data intake conventions, web shell and API health, database foundation, CI and VPS instructions.
Out of scope: domain feature development, live Gemini calls, mobile SDK installation, importing absent research, production launch.
Next: team uploads research under data/research/; review sources and agree schema before importer. Run setup/CI before VPS exposure.

## Verified locally
- pnpm 10.30.3 install succeeded; lockfile retained.
- Prisma 7.10.0 validate and generate succeeded.
- API + web ESLint and TypeScript checks passed.
- API health unit tests 2/2 passed, Next.js and API production builds passed.
- Actual API liveness 200; readiness 503 with database absent as expected.
- Docker is unavailable in this runner; real PostgreSQL startup/migration/readiness + VPS deployment are not verified. CI is configured, not yet observed.
- No Gemini calls; provider and UI features are plans, not implemented.
