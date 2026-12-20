# Claude Code — SanayiHub

You are implementing SİMBİYOZ, not redesigning the architecture. Read AGENTS.md first; then only the active task in docs/plans/implementation.md, docs/plans/HANDOFF.md and relevant skill.

## Execution
- User authorized web-first implementation, including a working interactive 2D/3D industrial map, with actual vertical slices, not a new planning-only response.
- Start from remote main; preserve all existing research and teammate commits. Work on `feat/sanayihub-web`; if it exists, fetch/resume it without rewriting history. Check status/logs first. Commit and push coherent checkpoints only when authorized credentials work; never force push.
- Read docs/design/README.md and inspect only the directly relevant mockup. They are visual reference images, not app backgrounds or verified geographic/data sources.
- Follow P1–P4 in implementation.md, prioritize the complete web demo flow. Then V2 web modules only if time and tests permit. Expo comes after web, not now.
- Backend owns all domain state/authorization. Next.js does not directly access PostgreSQL. No new stack or unnecessary packages. Gemini opt-in, no provider calls until explicitly configured; keep useful deterministic/demo workflows.
- Before each slice read matching skill; test it; update HANDOFF.md and implementation checklist; checkpoint frequently. If approaching context/quota limit, stop at next safe checkpoint instead of starting unfinished broad refactors.
- Show actual implementation, actual tests, source, and clear gaps. Do not claim actual real-company matches or energy metrics from concept images.
- Do not force push, wipe a database, expose secrets, deploy production, spend paid model quota, or upload private company data without explicit authorization.

## Low quota rule
No recursive repository dumps, web screenshots at every tiny change, repetition of README, or rereading huge lockfiles. Use grep/targeted paths. Reuse components/contracts and deterministic scripts. One vertical slice at a time; short progress notes. No spawned agents unless requested. HANDOFF.md is the continuation contract for GPT or Claude.
