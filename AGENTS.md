# SanayiHub engineering guide

ETIC-style modular monolith, web first, Expo later. Do not implement future features without a scoped task.

## Read first (low-token default)
Read this file + docs/plans/current-sprint.md; then only the relevant skill and architecture note. Never dump the entire repository, lockfile, generated files, raw research or chat history into context. Use targeted searches, small diffs, and concise handoffs. Do not re-read unchanged files. Keep a single canonical source for decisions. Before broad work, inspect git status and recent commits; preserve teammates' research changes.

## Boundaries
- NestJS API owns data, tenant isolation, authorization and business invariants. Next.js App Router web consumes REST/OpenAPI; Expo later uses the same contract.
- PostgreSQL + Prisma is source of truth. Avoid microservices, Redis, queues, Neo4j, Elasticsearch until justified. pgvector available for later, not required for initial match.
- No secret in git, browser, logs or prompts. Use .env.example placeholders.
- Data must preserve source URL/date/scope/units and verification state. Never fabricate missing values; null != zero. ASBAŞ vs AOSB distinct.
- AI suggestions are evidence-linked drafts, not legal/technical approvals. Deterministic filters first, Gemini bounded and cached; no paid calls by default.
- Decimal quantities with explicit units; money integer minor units + ISO currency. Explicit states, transactions and idempotency for commitments.
- No actual transport or waste handling without provider/authority checks; never represent platform as regulator.
- Do not send private factory data to external models without explicit permission.

## Workflow
1. Select one reviewable slice; update sprint when scope changes.
2. Read matching skill under skills/; declare contract, tests, assumptions.
3. Implement, run narrow verification then lint/typecheck/test/build; never claim unrun tests passed.
4. Keep docs/decisions synchronized. Report touched paths, commands, results, next step. Avoid force-push, database reset, destructive changes; ask when required.
5. Use setup commands in README. Generated Prisma and node_modules are not source.

## Skills
See skills/README.md. Project skills are authoritative; external skills require provenance and review. Do not blindly execute skill install scripts.
