# Architecture
```mermaid
flowchart TD
  W[Next.js web] --> A[NestJS REST / OpenAPI]
  M[Expo SDK 58] --> A
  A --> P[(PostgreSQL 17 + Prisma)]
  A --> G[Gemini provider - disabled until configured]
  R[Research staging] --> I[Validated research import]
  I --> P
```
ETIC baseline: pnpm workspaces, TypeScript strict, Next.js App Router React/Tailwind, NestJS REST/OpenAPI, PostgreSQL 17/Prisma adapter-pg, Docker Compose, CI. Use conventional modules/controller/application/repository boundaries, avoid generic abstractions. Store normalized relations in PostgreSQL. SQL graph traversal/recursive CTE or filtered relations before dedicated graph DB; vector extension only for measured semantic retrieval.
## V1.1

[API, data model, trust boundaries and test commands](v1.1.md) cover identity, teams, claims, directory, source flows, matching, SİM history, listings, offers, messages, logistics, energy and capacity. Prisma models and migration history are canonical. Permission checks belong to NestJS and apply to assistant tools as well as REST routes.

The deployment unit is one web service, one NestJS application and PostgreSQL. [Server 2](deployment.md) uses separate database identities for migrations and runtime. Production email, private object storage, malware screening and authorized carrier integration remain open.
