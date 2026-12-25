# Lab 11 — Beacon, the capstone

## Goal

Run, understand and extend a small but complete multi-tenant SaaS: magic links, organizations, roles, plan limits, signed billing webhooks, background checks, notifications, an audit log and a public status page.

Course page with all steps, hints and solutions: `docs/modules/11-capstone/02-build.md`

## Prerequisites

- Node.js 24 or newer (`node -v`)
- No Docker: Postgres runs inside the Node process ([PGlite](https://pglite.dev/)), no accounts, no keys

## Run it

```bash
npm install
npm test            # 9 tests
npm run typecheck   # no output = no type errors
npm run dev         # http://localhost:3000, restarts on changes
```

Another port: `PORT=3001 npm run dev` (PowerShell: `$env:PORT=3001; npm run dev`).

## Guided tour

| File | What it does |
| --- | --- |
| `src/db.ts` | Schema, RLS, `withTenant`, `audit`, `enqueue` |
| `src/plans.ts` | Plans and roles as data |
| `src/app.ts` | Pipeline and all routes |
| `src/worker.ts` | Checks, incidents, notification jobs |
| `src/server.ts` | Connects real dependencies, demo controls |
| `public/` | Small UI without a framework, to be replaced by you |

## Exercises

1. Invitations
2. One email per person
3. A real check, safe against SSRF
4. Stripe in test mode
5. Real Postgres
6. Live updates
7. Take an existing gap seriously

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **No sign-in link**: it is printed in the terminal, not sent.
- **Everything is gone after a restart**: the database is in memory. Set `DATA_DIR=./data` to keep it.
