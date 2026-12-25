# Lab 04 — A job queue with retries

## Goal

Understand a job queue by reading one that fits on two screens, then use it to build something people wait for.

Course page with all steps, hints and solutions: `docs/modules/04-async/lab.md`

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
| `src/queue.ts` | `enqueue`, `claim`, `backoffMs`, `runOne`: the whole queue |
| `src/cache.ts` | Cache-aside with TTL and single-flight, and `tenantKey()` |
| `src/server.ts` | An API that accepts reports, plus a worker whose handler fails 40 percent of the time |
| `test/async.test.ts` | Eight tests, including crash recovery and rollback |

## Exercises

1. Bury poison jobs
2. Fairness
3. Extend the lease
4. Build the UI

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
- **A job is stuck in `running`**: its worker was stopped. It becomes available again after the visibility timeout.
