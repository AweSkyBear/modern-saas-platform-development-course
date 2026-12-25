# Set up your environment

> After this page you can run every lab in the course. It should take about ten minutes.

## What you need

| Tool | Why | Required? |
| --- | --- | --- |
| **Node 24+** | Runs the labs. TypeScript files run directly, with no build step. | Yes |
| **Git** and an editor | Reading and changing code | Yes |
| **curl** or a REST client | Poking at APIs. On Windows use Git Bash for the multi-line examples. | Recommended |
| **Docker** | Only to build the sample image in Module 08 | Optional |

```bash
node --version   # v24 or newer
```

If you need to switch versions, use a version manager such as [fnm](https://github.com/Schniz/fnm):
`fnm install 24 && fnm default 24`.

## Postgres without installing Postgres

Labs that need a database use **PGlite**: the real Postgres engine compiled to WebAssembly, running
inside the Node process. Transactions, constraints and row-level security behave like the real thing,
because it is the real thing.

```ts
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite() // in memory; pass a folder name to keep the data
const { rows } = await db.query('select 1 + 1 as two')
```

It has one important limit: there is a **single connection**, so transactions run one after another.
That is fine for learning and for tests, but production uses a Postgres server and a connection pool.
The SQL in the labs works on both.

## Run your first lab

```bash
cd labs/01-edge
npm install
npm test
```

You should see seven passing tests. Then start it:

```bash
npm run dev
```

```bash
# in a second terminal
curl -i -H "Host: acme.beaconstatus.example" localhost:3000/
```

The response contains `x-cache: MISS`. Run it again within ten seconds and it says `HIT`. You have just
run a tiny CDN.

## How labs are organized

```text
labs/NN-name/
  README.md     what it is, how to run it, exercises
  src/          the code: start with the file named in the README
  test/         tests that double as the specification
```

Every lab supports the same commands: `npm run dev`, `npm test` and `npm run typecheck`. The exception
is lab 08, which is a command-line tool and has `npm run check` in place of `dev`.

::: tip 🌉 Frontend bridge
Read the tests first, as you would read the stories of an unfamiliar component. They show what the code
promises before you see how it keeps that promise.
:::

## Prefer the browser?

Open the repository in **GitHub Codespaces**. The included dev container has Node and Docker
preinstalled, and personal accounts get a free monthly quota.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Unknown file extension ".ts"` | Your Node is too old. Check `node --version`. |
| `EADDRINUSE: 3000` | Something else uses the port. Run `PORT=3100 npm run dev` (PowerShell: `$env:PORT=3100; npm run dev`). |
| Login does not stick in Safari | The labs use `Secure` cookies, which Safari refuses on `http://localhost`. Use Chrome, Edge or Firefox. |

Next: [Module 01, Frontend & Edge](/modules/01-edge/).
