# Lab 01 — An edge router

## Goal

Run a miniature CDN that serves five surfaces from one process, see its cache at work, and extend it.

Course page with all steps, hints and solutions: `docs/modules/01-edge/lab.md`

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
| `src/edge.ts` | `resolveHost()` maps a hostname to a surface and tenant. `createEdge()` is the cache. |
| `src/origin.ts` | Fake origins that count renders and set `Cache-Control` per surface |
| `src/server.ts` | Connects them on port 3000 |
| `test/edge.test.ts` | Seven tests: routing, HIT/STALE, tenant separation, spoofing, purging |

## Exercises

1. Ignore tracking parameters
2. Collapse simultaneous misses
3. Serve stale on error

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
