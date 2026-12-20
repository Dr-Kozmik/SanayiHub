# Agent handoff — canonical continuation state

Last update: 2026-12-20 (prepared for Claude Sonnet).

## Repository status
- Prior main: c114f5a (README/product architecture), P0 foundation from ef1c2b2.
- Main implementation not started. New plan, design references and Claude instructions are committed separately.
- Branch to create/resume: feat/sanayihub-web. Always fetch and inspect actual remote head; never assume this file's prior SHA is latest.
- Working tree: not inspected on user's server. No user/server credentials used here.
- Research directory at preparation: README only; teammate may add data anytime. Preserve it; use explicit demo fixtures until reviewed.
- Existing verification P0: pnpm 10.30.3 install, Prisma validate/generate, lint/typecheck, 2 health tests, API/web build passed; real PostgreSQL/migration/VPS not verified on prior runner. No Gemini calls.

## Current checkpoint
A — baseline, then B onward (docs/plans/implementation.md). UI reference docs/design/README.md. No feature work completed in this handoff.
## Update after EVERY coherent slice
- Date/time:
- Branch + actual last verified commit:
- Completed items / paths:
- Commands and observed results (pass/fail/not-run + reason):
- Running services/ports and migration/seed state:
- Pending changes / blockers / known risks:
- Exact next action and files to read:
- Push status (verified remote SHA if pushed):
Do not write keys/tokens/passwords to this file. Keep this concise (<~1 page after initial state). If approaching limit, finish safe checkpoint, commit changed code + handoff, push current branch if authorized, and tell user exact branch/commit. If stopped abruptly, successor must inspect git status, recent commits, diff and tests before continuing; don't trust checklist alone.
