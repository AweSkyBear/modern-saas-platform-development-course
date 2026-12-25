# Modern SaaS Platform Development

A hands-on course for experienced frontend developers who want to understand, design and build a **complete SaaS platform**: what happens around the API, and why.

**12 modules · 34 lessons · 10 labs and a capstone · no Docker, accounts or keys needed.**
Every lesson combines text, an animated narrated walkthrough, a quiz, and a *build or buy* recommendation. Some add a short video.

| # | Module | Lab |
| --- | --- | --- |
| 00 | Start Here: the platform map, setup | — |
| 01 | Frontend & Edge: surfaces, rendering, CDN | an edge cache |
| 02 | Backend & APIs: modular monolith, contracts, real-time | a dependable API |
| 03 | Data & Multi-Tenancy: data model, isolation, row-level security | tenants that cannot see each other |
| 04 | Cache, Jobs & Files: Redis, background jobs, object storage | a job queue in Postgres |
| 05 | Identity & Access: sessions, SSO/SCIM, permissions | sign-in, invitations, roles |
| 06 | Billing & Entitlements: subscriptions, webhooks, metering, flags | webhooks to entitlements |
| 07 | Integrations & Growth: notifications, public API, analytics, CRM | outbound webhooks |
| 08 | Shipping & Infrastructure: CI/CD, cloud, zero-downtime releases | a migration safety gate |
| 09 | Observability & Scaling: telemetry, SLOs, incidents, scaling | per-tenant telemetry |
| 10 | Security & Compliance: baseline, audit log, SOC 2 & GDPR | a tamper-evident audit log |
| 11 | Capstone: **Beacon**, a small complete SaaS | reference implementation |

It complements the *Backend Patterns* course: that one goes deep into backend techniques, this one goes across the whole platform.

## Start

Requires Node.js 24 or newer.

```bash
npm install
npm run docs:dev        # http://localhost:5173
```

Run a lab:

```bash
cd labs/01-edge
npm install
npm test
npm run dev             # http://localhost:3000
```

Or jump straight to the result: `labs/11-capstone`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run docs:build` / `docs:preview` | Build the site and view the result |
| `npm run verify:lessons` | Checks that all lessons, walkthroughs and quizzes are complete |
| `npm run verify:labs` | Installs, type-checks and tests all labs |
| `npm run verify:videos` | Checks that all embedded videos still exist |

## Publish for free

**GitHub Pages** is prepared: push the folder to a repository, select *Settings → Pages → Source: GitHub Actions*, and push to `main`. The base path and lab links are set automatically.

**Netlify** uses the included `netlify.toml`. **Cloudflare Pages** and **Vercel**: build command `npm run docs:build`, output `docs/.vitepress/dist`, `NODE_VERSION=24`. For these, set `COURSE_REPO=https://github.com/<user>/<repo>`, so that lab links lead to your
repository.

## Contributing

Begin with [SPEC.md](SPEC.md), then [docs/SPEC.md](docs/SPEC.md) for lessons and [labs/SPEC.md](labs/SPEC.md) for labs. The curriculum lives in [docs/.vitepress/course.ts](docs/.vitepress/course.ts).
