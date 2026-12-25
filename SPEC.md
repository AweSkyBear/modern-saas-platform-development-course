# SPEC — Modern SaaS Platform Development

> Master specification. Every part has its own `SPEC.md` (see [Spec index](#spec-index)). If one conflicts with this file, **this file wins**.

## 1. Goal

Take an experienced frontend developer to the point where they can **design, build and judge a complete SaaS platform**: not only the API, but tenancy, identity,
billing, integrations, delivery, observability and compliance, and the decision which of those to build, buy or postpone.

The course is deliberately **broad**. It explains each building block well enough to use it properly and to know when to dig deeper.

## 2. Audience & assumptions

| They already know | They probably don't know (yet) |
| --- | --- |
| TypeScript, a UI framework, build tools, DevTools | How a platform is divided and why |
| Some Node.js, basic SQL/Postgres, what a JWT is | Tenant isolation, RLS, SSO/SCIM, permission models |
| Calling REST APIs | Webhooks, idempotency, queues, entitlements |
| Deploying a frontend | Zero-downtime migrations, SLOs, SOC 2, GDPR |

So Node, SQL and HTTP basics are **not** taught. Every concept is bridged from something frontend developers know.

## 3. Running example

**Beacon**, a multi-tenant status-page and uptime product. It needs every building block for a natural reason. Tenants: Acme and Globex. People: Ada (owner), Max, Bo (members), Gus (Globex),
Eve (attacker). Domains: `beacon.example`, `app.`, `api.`, `docs.`, `*.beaconstatus.example`.

## 4. Learning format (per lesson)

Why it matters → concepts with a 🌉 frontend bridge → ▶ animated walkthrough (`<SequencePlayer>`) → 🎬 optional verified video → ⚖️ build or buy → pitfalls → quiz → key takeaways. Every module ends with a runnable
lab in `labs/NN-*`.

## 5. Curriculum

| # | Module | Layer of the platform | Lab |
| --- | --- | --- | --- |
| 00 | Start Here | the map | — |
| 01 | Frontend & Edge | Frontend & Edge | `01-edge` |
| 02 | Backend & APIs | Backend & Data | `02-api` |
| 03 | Data & Multi-Tenancy | Backend & Data | `03-tenancy` |
| 04 | Cache, Jobs & Files | Backend & Data | `04-async` |
| 05 | Identity & Access | Identity & Monetization | `05-identity` |
| 06 | Billing & Entitlements | Identity & Monetization | `06-billing` |
| 07 | Integrations & Growth | Integrations & Growth | `07-integrations` |
| 08 | Shipping & Infrastructure | DevOps & Security | `08-shipping` |
| 09 | Observability & Scaling | DevOps & Security | `09-observability` |
| 10 | Security & Compliance | DevOps & Security | `10-compliance` |
| 11 | Capstone: Beacon | all | `11-capstone` |

Plus **Reference**: decision guides, checklists, glossary, resources. `docs/.vitepress/course.ts` is the source of truth for titles, order and duration.

## 6. Tech choices

| Concern | Choice | Reason |
| --- | --- | --- |
| Course site | VitePress 1.6 | Markdown + Vue components, static, free hosting |
| Labs | TypeScript on Node 24 (native type stripping), Hono, zod, `node:test` | No build step, web-standard APIs |
| Database | **PGlite** (Postgres in the Node process) | Real SQL and RLS without Docker or accounts |
| Vendors (payment, email, IdP) | Fakes inside the labs | No keys, no cost, deterministic tests |

## 7. Layout

```
SPEC.md · README.md · package.json
docs/            site: .vitepress/ (config, course.ts, theme), start/, modules/NN-slug/, reference/
labs/NN-slug/    self-contained, runnable lab + README.md
scripts/         verify-lessons, verify-labs, verify-videos
.devcontainer/   Codespaces · .github/workflows/  docs deploy + labs CI
```

`SPEC.md` files inside `docs/` are not published.

## 8. Definition of done

- Every lesson in `course.ts` exists and follows the template: `npm run verify:lessons`
- Every lab installs, type-checks and passes its tests: `npm run verify:labs`
- Every video exists: `npm run verify:videos`
- `npm run docs:build` succeeds without dead links

## Spec index

| Part | Spec |
| --- | --- |
| Site & authoring | [docs/SPEC.md](docs/SPEC.md) |
| Labs | [labs/SPEC.md](labs/SPEC.md) |
| 00 Start Here | [docs/start/SPEC.md](docs/start/SPEC.md) |
| 01 Frontend & Edge | [docs/modules/01-edge/SPEC.md](docs/modules/01-edge/SPEC.md) |
| 02 Backend & APIs | [docs/modules/02-api/SPEC.md](docs/modules/02-api/SPEC.md) |
| 03 Data & Multi-Tenancy | [docs/modules/03-tenancy/SPEC.md](docs/modules/03-tenancy/SPEC.md) |
| 04 Cache, Jobs & Files | [docs/modules/04-async/SPEC.md](docs/modules/04-async/SPEC.md) |
| 05 Identity & Access | [docs/modules/05-identity/SPEC.md](docs/modules/05-identity/SPEC.md) |
| 06 Billing & Entitlements | [docs/modules/06-billing/SPEC.md](docs/modules/06-billing/SPEC.md) |
| 07 Integrations & Growth | [docs/modules/07-integrations/SPEC.md](docs/modules/07-integrations/SPEC.md) |
| 08 Shipping & Infrastructure | [docs/modules/08-shipping/SPEC.md](docs/modules/08-shipping/SPEC.md) |
| 09 Observability & Scaling | [docs/modules/09-observability/SPEC.md](docs/modules/09-observability/SPEC.md) |
| 10 Security & Compliance | [docs/modules/10-compliance/SPEC.md](docs/modules/10-compliance/SPEC.md) |
| 11 Capstone | [docs/modules/11-capstone/SPEC.md](docs/modules/11-capstone/SPEC.md) |
| Reference | [docs/reference/SPEC.md](docs/reference/SPEC.md) |
