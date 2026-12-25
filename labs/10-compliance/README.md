# Lab 10 — A tamper-evident audit log

## Goal

Build trust in a table. It refuses changes, notices manipulation, and can still forget a person.

Course page with all steps, hints and solutions: `docs/modules/10-compliance/lab.md`

## Prerequisites

- Node.js 24 or newer (`node -v`)
- No Docker: Postgres runs inside the Node process ([PGlite](https://pglite.dev/)), no accounts, no keys

## Run it

```bash
npm install
npm test            # 6 tests
npm run typecheck   # no output = no type errors
npm run dev         # http://localhost:3000, restarts on changes
```

Another port: `PORT=3001 npm run dev` (PowerShell: `$env:PORT=3001; npm run dev`).

## Guided tour

| File | What it does |
| --- | --- |
| `src/audit.ts` | Table, triggers, `audit()`, `verifyChain()`, `list()`, `eraseUser()` |
| `src/server.ts` | Role changes that leave a trace, and endpoints to read and verify the log |
| `test/audit.test.ts` | Six tests, including an attacker with full database rights |

## Exercises

1. Transaction or nothing
2. Export with proof
3. Impersonation
4. Retention

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
