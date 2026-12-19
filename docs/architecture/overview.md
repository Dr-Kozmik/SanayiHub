# Architecture
```mermaid
flowchart TD
  W[Next.js web] --> A[NestJS REST / OpenAPI]
  M[Expo - later] -.-> A
  A --> P[(PostgreSQL 17 + Prisma)]
  A --> G[Gemini provider - disabled until configured]
  R[Research staging] --> I[Validated import - planned]
  I --> P
```
ETIC baseline: pnpm workspaces, TypeScript strict, Next.js App Router React/Tailwind, NestJS REST/OpenAPI, PostgreSQL 17/Prisma adapter-pg, Docker Compose, CI. Use conventional modules/controller/application/repository boundaries, avoid generic abstractions. Store normalized relations in PostgreSQL. SQL graph traversal/recursive CTE or filtered relations before dedicated graph DB; vector extension only for measured semantic retrieval.
## Planned API modules
identity, organizations, zones, company-profiles, research-import, material-catalog, listings, symbiosis, offers, logistics, impact, notifications, admin, energy (later), shared-capacity (later). Infrastructure: database, AI provider, configuration, logging. Keep DTOs independent of persistence. REST /api/v1; bounded pagination; standardized errors, idempotent mutations, clear RBAC and tenancy.
## Data model plan (not implemented)
Zone; Company/Facility; User/Membership; Source/Observation; Material/Process; ResourceFlow (INPUT/OUTPUT), Listing/Need; CompatibilityRule; Match/MatchEvidence/Feedback; Offer/Agreement; Shipment/ShipmentStop/Carrier; ImpactEstimate; EnergyReading (later). Units, material grade, regulatory class, availability and source timestamps required where applicable. Match stores source/target IDs, rule and version, score components, uncertainty, evidence and review status.
## Infrastructure phases
Now: one API, one web, one DB. Optional Mailpit for later auth. Later: object storage for docs, Redis for queues/cache only when needed; outbox jobs for async matches; no mandatory Neo4j/RabbitMQ/OpenSearch. Do not add Expo dependencies until mobile phase.
