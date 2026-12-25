# Lab 05 — Invitations & roles

## Goal

Run an API with sessions, invitations and four roles, attack it from several angles, and add a role without touching a handler.

Course page with all steps, hints and solutions: `docs/modules/05-identity/lab.md`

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
| `src/policy.ts` | Roles, permissions, `can()` and `canAssign()` |
| `src/app.ts` | Sessions, organizations, invitations, member management |
| `src/server.ts` | Prints "emails" to the terminal |
| `test/access.test.ts` | Seven tests: escalation, stolen links, last owner, revocation |

## Exercises

1. Add a billing manager
2. Let people leave
3. List and revoke sessions

Hints and solutions are on the course page.

## Troubleshooting

- **`ERR_UNKNOWN_FILE_EXTENSION ".ts"`**: your Node version is too old. Install Node 24.
- **`EADDRINUSE`**: something is already using port 3000. Choose another port.
- **curl commands fail in PowerShell**: use Git Bash, or `curl.exe` with escaped quotes.
- **`401` although you signed in with curl**: the cookies are `Secure`, and many curl versions refuse to store them over plain HTTP. Send the `cookie` header by hand as shown on the lab page.
