# Lab: a contract-first API

**Goal:** run an API in which the server and the client share one schema file, then break the contract on purpose
and see where it fails.

<LabLink lab="02-api" />

**Time:** about 60 minutes. **Infrastructure:** none. Data lives in memory.

## What is in the box

| File | What it does |
| --- | --- |
| `src/contract.ts` | The zod schemas: input, output, page and problem |
| `src/app.ts` | The pipeline and routes: auth, validation, idempotency, cursor list, SSE |
| `src/client.ts` | A typed client that validates every response |
| `test/api.test.ts` | Seven tests that run client and server together, without a network |

## Step 1 — run it

```bash
cd labs/02-api
npm install
npm test
npm run dev
```

## Step 2 — meet the errors

```bash
# no token → 401
curl -s localhost:3000/v1/monitors

# a bad URL and an unknown field → 422 with field errors
curl -s localhost:3000/v1/monitors -H "authorization: Bearer acme-token" \
  -d '{"name":"Home","url":"http://acme.example","orgId":"globex"}'
```

Look at the `errors` array. The unknown field is reported too: `strictObject` refuses the attempt to choose a tenant.

## Step 3 — retry safely

Send this twice:

```bash
curl -si localhost:3000/v1/monitors -H "authorization: Bearer acme-token" -H "idempotency-key: demo-1" \
  -d '{"name":"Home","url":"https://acme.example"}'
```

Both answers contain the same id. The second also has `idempotent-replay: true`. Change the name and send it again
with the same key to get a `409`.

## Step 4 — watch it live

```bash
curl -N localhost:3000/v1/events -H "authorization: Bearer acme-token"
```

Create monitors from another terminal, once with `acme-token` and once with `globex-token`. Only Acme's appear. Stop
the stream, create another, and reconnect with `-H "last-event-id: 1"` to have the missed events replayed.

## Step 5 — break the contract

In `src/app.ts`, change `toDto` so that it returns `title` instead of `name`. TypeScript complains. Silence it with a
cast and run the tests: the *client* now fails with a precise message about `name`. Compare that with an
`undefined` in a table cell three components away. Undo the change.

## Exercises

### 1. Add an update endpoint

Add `PATCH /v1/monitors/:id` that accepts any subset of the input fields.

::: details Hint
`MonitorInput.partial()` is close, but not right. In zod, a field with a default stays filled in by the default even
when it is partial, so a `PATCH` that changes only the name would also reset the interval. Define the fields without
the default, build the update schema from those, and add the default only in the create schema.
:::

### 2. Protect against lost updates

Two people edit the same monitor. The second save silently overwrites the first. Return an `ETag` from the read
endpoint and require `If-Match` on `PATCH`.

::: details Solution
Give each monitor a `version` number that increases with every update. Return `ETag: "3"`. On `PATCH`, answer
`428 Precondition Required` when `If-Match` is missing and `412 Precondition Failed` when it differs. The UI reacts to
`412` with "This was changed by someone else. Reload?"
:::

### 3. Expire idempotency keys

The `Map` grows forever. Store a timestamp and ignore entries older than 24 hours.

::: details Hint
Pass `now` into `createApp` as lab 01 does, so the test can jump ahead by a day without waiting.
:::

## Stretch goals

- Generate an OpenAPI document from the contract. `z.toJSONSchema()` does most of the work.
- Handle two *simultaneous* requests with the same key. Which one wins, and what does the other receive?

## What you practiced

Shared schemas, problem details, idempotency, cursor pagination, resumable SSE, and answering `404` across tenants.
