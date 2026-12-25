# Lab 09 — Per-tenant telemetry

## Goal

Give an API logs, metrics and an alert rule, and use them to answer questions about one customer.

Course page with all steps, hints and solutions: `docs/modules/09-observability/lab.md`

## Prerequisites

- Node.js 24 or newer (`node -v`)
- No Docker, no accounts, no keys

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
| `src/context.ts` | `AsyncLocalStorage` for the request context, and a JSON logger that redacts secrets |
| `src/metrics.ts` | RED metrics in Prometheus format, `burnRate()` and `shouldPage()` |
| `src/app.ts` | Middleware that connects them, with three routes |
| `test/telemetry.test.ts` | Six tests, including two requests that must not mix |

## Exercises

1. Slow requests
2. Tenants at the edge of their SLO
3. Alert on silence
4. Follow a job

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
