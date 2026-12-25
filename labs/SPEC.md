# SPEC — Hands-on labs

Parent: [../SPEC.md](../SPEC.md). Each lab is **self-contained**: its own `package.json`, no workspace tooling.

## Conventions

- Node 24+, ESM, TypeScript run directly (`node src/server.ts`). Erasable syntax only: no `enum`, `namespace` or parameter properties. Relative imports end in `.ts`, types use `import type`.
- Scripts: `dev`, `start`, `test`, `typecheck`. Lab 08 is a command-line tool and has `check` instead of `dev`/`start`.
- **No Docker, accounts or keys.** Postgres is PGlite in the same process. Vendors are fakes. Secrets are generated at start.
- `createApp(deps)` receives database, clock and vendors, so tests call `app.request()` without a network. `server.ts` connects the real dependencies.
- Port 3000, changed with `PORT`.
- Tests describe **guarantees** ("tenants cannot see each other"), including the attack or race that they prevent.
- Little code and short files. A lab shows one idea; comments explain *why*.

## Catalogue

| Lab | Builds |
| --- | --- |
| 01-edge | Edge cache in front of an origin: TTL, stale-while-revalidate, purge |
| 02-api | Request pipeline, Problem Details, cursor pagination, idempotency, SSE |
| 03-tenancy | Shared tables with row-level security and a tenant context |
| 04-async | Postgres job queue, token bucket, presigned uploads |
| 05-identity | Sessions, magic links, invitations, roles and permissions |
| 06-billing | Signed payment webhooks → entitlements, with a fake provider |
| 07-integrations | API keys, outbound webhooks with retries, SSRF guard |
| 08-shipping | Migration linter for CI, percentage rollout, Dockerfile |
| 09-observability | Automatic request context, redacting logger, RED metrics, burn-rate alert |
| 10-compliance | Append-only audit log with hash chain and erasure |
| 11-capstone | Beacon: all of it together, with a small UI |

## README structure

Goal · Prerequisites · Run it · Guided tour · Exercises (titles; hints and solutions are on the course page) · Troubleshooting.

## Acceptance

`npm run verify:labs` in the root installs what is missing, type-checks and tests every lab. The commands on the lab pages work against `npm run dev`.
