# Lab 02 — A contract-first API

## Goal

Run an API in which the server and the client share one schema file, then break the contract on purpose and see where it fails.

Course page with all steps, hints and solutions: `docs/modules/02-api/lab.md`

## Prerequisites

- Node.js 24 or newer (`node -v`)
- No Docker, no accounts, no keys

## Run it

```bash
npm install
npm test            # 7 tests
npm run typecheck   # no output = no type errors
npm run dev         # http://localhost:3000, restarts on changes
```

Another port: `PORT=3001 npm run dev` (PowerShell: `$env:PORT=3001; npm run dev`).

## Guided tour

| File | What it does |
| --- | --- |
| `src/contract.ts` | The zod schemas: input, output, page and problem |
| `src/app.ts` | The pipeline and routes: auth, validation, idempotency, cursor list, SSE |
| `src/client.ts` | A typed client that validates every response |
| `test/api.test.ts` | Seven tests that run client and server together, without a network |

## Exercises

1. Add an update endpoint
2. Protect against lost updates
3. Expire idempotency keys

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
