---
name: implement-api-endpoint
description: NestJS endpoint, controllers, DTO, REST/OpenAPI, tenant ownership
---

# Implement Api Endpoint

Read AGENTS and module contract. Define authorization, resource ownership and error envelope. Validate all inputs; keep controllers thin; scope pagination. Critical writes require idempotency, transaction and state transitions. Test unauthorized/cross-tenant, duplicate, invalid inputs, success. Update OpenAPI and documentation.

Use the narrowest relevant tests and update canonical docs if the contract or status changes.
