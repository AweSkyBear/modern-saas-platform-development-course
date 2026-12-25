# Lab 06 — Webhooks to entitlements

## Goal

Follow a payment event from a signed webhook to an unlocked limit, and make sure that forged, duplicated and late events do no harm.

Course page with all steps, hints and solutions: `docs/modules/06-billing/lab.md`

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
| `src/signature.ts` | Signs and verifies in Stripe's format, in 15 lines |
| `src/provider.ts` | `FakeStripe`: owns subscriptions, produces signed events |
| `src/entitlements.ts` | Plans, grace period, `resolve()` with overrides |
| `src/app.ts` | The webhook endpoint and one limited resource |
| `test/billing.test.ts` | Seven tests, including out-of-order delivery |

## Exercises

1. Test the failure path
2. Overrides that expire
3. Downgrade without data loss
4. Reconcile

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
- **`402` from the start**: the demo keeps state in memory. Restart the server for a fresh organization.
