---
name: ai-gemini-budget
description: Gemini adapter, matching inference, structured output and quota
---

# Ai Gemini Budget

Read docs/architecture/ai-matching.md. Deterministic candidate filters first; top-k and input/output caps. Use server-only key, explicit disable, quota reservation, cache hash, timeout/limited retry; fake provider tests. Validate JSON, source IDs and uncertainty; no direct writes. Record token usage and attempts; no live calls without approval.

Use the narrowest relevant tests and update canonical docs if the contract or status changes.
