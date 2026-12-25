# Lab 03 — Prove tenants cannot leak

## Goal

See row-level security stop real mistakes in a real Postgres, then extend the schema without opening a hole.

Course page with all steps, hints and solutions: `docs/modules/03-tenancy/lab.md`

## Prerequisites

- Node.js 24 or newer (`node -v`)
- No Docker: Postgres runs inside the Node process ([PGlite](https://pglite.dev/)), no accounts, no keys

## Run it

```bash
npm install
npm test            # 8 tests
npm run typecheck   # no output = no type errors
npm run dev         # http://localhost:3000, restarts on changes
```

Another port: `PORT=3001 npm run dev` (PowerShell: `$env:PORT=3001; npm run dev`).

## Guided tour

| File | What it does |
| --- | --- |
| `src/schema.ts` | Tables, composite foreign key, policies, and the `app_user` role |
| `src/db.ts` | `withTenant()`, and `unprotectedTables()` for CI |
| `src/server.ts` | Two tenants behind one endpoint that has **no `where` clause** |
| `test/isolation.test.ts` | Eight attacks |

## Exercises

1. Add status page subscribers
2. Close the last gap
3. Offboard a customer

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
