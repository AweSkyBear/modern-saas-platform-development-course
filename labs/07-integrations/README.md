# Lab 07 — Outbound webhooks

## Goal

Operate a webhook sender that customers could trust, and see why each of its safety measures exists.

Course page with all steps, hints and solutions: `docs/modules/07-integrations/lab.md`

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
| `src/api-keys.ts` | Create, authenticate, scope and revoke keys. Only hashes are stored. |
| `src/webhooks.ts` | Signing (Standard Webhooks), URL checks, retry schedule, disabling endpoints |
| `src/server.ts` | An API protected by a key, a worker loop, and the pretend customer |
| `test/integrations.test.ts` | Six tests with a fake clock, so a day of retries takes milliseconds |

## Exercises

1. A resend button
2. Rotate the secret
3. Check the resolved address
4. Key expiry and "last used"

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
- **`401`**: the API key changes on every start. Copy the current one from the terminal.
