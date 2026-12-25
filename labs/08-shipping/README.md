# Lab 08 — A migration safety gate

## Goal

Let CI refuse migrations that would break the running version or lock a busy table, and repair one that fails.

Course page with all steps, hints and solutions: `docs/modules/08-shipping/lab.md`

## Prerequisites

- Node.js 24 or newer (`node -v`)
- No Docker, no accounts, no keys
- Docker is optional, only for building the image.

## Run it

```bash
npm install
npm test            # 5 tests
npm run typecheck   # no output = no type errors
npm run check       # exits with 1 on purpose: 003_risky.sql is dangerous
```

## Guided tour

| File | What it does |
| --- | --- |
| `src/check-migrations.ts` | Seven rules, each a small function and an explanation |
| `src/cli.ts` | Reads a folder, prints findings, exits with 1 |
| `src/rollout.ts` | Stable percentage rollouts by organization |
| `migrations/` | Three migrations. The third is wrong on purpose. |
| `Dockerfile`, `workflows/ci.yml` | Templates for your own project |

## Exercises

1. Repair the migration
2. Write a rule
3. Forbid mixing
4. Roll out by percentage

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`npm run check` ends with an error**: that is intended. `003_risky.sql` is dangerous until you repair it.
- **There is no `npm run dev`**: this lab is a command-line tool.
