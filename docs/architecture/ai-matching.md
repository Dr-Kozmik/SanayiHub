# AI matching — Kaan's industrial symbiosis concept
ETIC reference: docs/decisions/0023-gemini-knowledge-provider.md and apps/api/src/infrastructure/ai/gemini-{client,budget.service}.ts in Dr-Kozmik/Etic.
## Algorithm (planned)
1. Ingest company profiles + research using traceable facts; normalize material, grade, process, unit, supply/demand, zone, restrictions. Unknown stays null.
2. PostgreSQL relation graph: company PRODUCES/CONSUMES material, process TRANSFORMS, material POSSIBLY_SUBSTITUTES material, company LOCATED_IN zone. Store directed typed edges and provenance, not an all-to-all vector similarity graph.
3. Deterministic candidate retrieval, filter hard constraints (quantity/unit, legal classification, material grade/contamination, location, availability, incompatible destination). Unknown constraints require review, not automatic approval.
4. Rank candidates with transparent components (material/process fit, needs, availability, distance, evidence); score is heuristic not probability. Gemini only on shortlisted uncertain cases (top 5 maximum per event initially), structured JSON with candidate IDs, reasoning, missing checks, evidence IDs, no invented figures.
5. Validate model output against schema and DB IDs. Evidence not in request rejected. Persist proposal + input hash/rules/model/prompt version. Human acceptance/rejection with reason; update rule quality offline, no automatic model training.
6. Recompute only affected neighborhood on relevant edits; no full dataset per request. Multiple-step paths later.
## Provider contract
Server-only configurable Gemini API key/model, disabled by default. Implement provider adapter with fake test provider and explicit unavailable response. Do not call Gemini from browser, Expo or CI. API key not subscription credential. Use an approved project and confirm model availability before live usage.
## Quota strategy
- deterministic matches without AI; cache normalized inputs and results by model + prompt version + data hash; deduplicate concurrent jobs.
- default 50 attempted calls/day globally, 5/day/user proposed; 12k input chars, 1024 output tokens; limit concurrent requests and daily token spend in DB. Reserve quota atomically before external request; 429 backoff, bounded retry, timeout; never silently upgrade model.
- track attempts, successes, input/output/thinking tokens where returned; failure may still cost; admin usage and kill switch. Do not promise currency cap based on call count.
- Gemini receives minimum authorized fields, no private operational data unless approved.
- low-context coding agent: targeted docs and skills, bounded reads, compact handoff. Do not feed raw company corpora into coding prompts.
## Acceptance
Repeat same input produces one cached proposal; disabled key makes zero calls; invalid output rejected; tenant isolation; evidence-linked candidate; no unauthorized transaction. Live test only with explicitly configured key and authorized input.
