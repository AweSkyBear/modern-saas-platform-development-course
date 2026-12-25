# SPEC — Module 02: Backend & APIs

Parent: [../../../SPEC.md](../../../SPEC.md) · Authoring rules: [../../SPEC.md](../../SPEC.md) · Lab: `labs/02-api`

| File | Must cover | Walkthrough |
| --- | --- | --- |
| `01-backend-shape.md` | Modular monolith, module boundaries, when to split, gateway role, request pipeline, language choice | Request through the pipeline |
| `02-api-contracts.md` | REST/GraphQL/tRPC choice, shared schemas and OpenAPI, problem details, idempotency keys, cursors, evolution | Double click with an idempotency key |
| `03-realtime.md` | Polling vs SSE vs WS, resume, fan-out via pub/sub, tenant scoping, invalidation events | SSE across two servers |

Lab: Hono + zod contract, typed client, RFC 9457 errors, idempotency, cursor pagination, SSE.
