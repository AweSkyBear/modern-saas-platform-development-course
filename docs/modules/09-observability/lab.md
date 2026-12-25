# Lab: per-tenant telemetry

**Goal:** give an API logs, metrics and an alert rule, and use them to answer questions about one customer.

<LabLink lab="09-observability" />

**Time:** about 60 minutes. **Infrastructure:** none.

## What is in the box

| File | What it does |
| --- | --- |
| `src/context.ts` | `AsyncLocalStorage` for the request context, and a JSON logger that redacts secrets |
| `src/metrics.ts` | RED metrics in Prometheus format, `burnRate()` and `shouldPage()` |
| `src/app.ts` | Middleware that connects them, with three routes |
| `test/telemetry.test.ts` | Six tests, including two requests that must not mix |

## Step 1 — run it

```bash
cd labs/09-observability
npm install
npm test
npm run dev
```

```bash
curl -s localhost:3000/monitors/1 -H "x-demo-org: acme"
curl -s localhost:3000/monitors/2 -H "x-demo-org: globex"
curl -s localhost:3000/boom -H "x-demo-org: acme"
curl -s localhost:3000/metrics
```

Look at the terminal. The line `monitor loaded` comes from a function that knows nothing about requests, yet it contains `requestId` and `orgId`.

## Step 2 — investigate like support

`/boom` returned a `requestId`. Imagine a customer sends it to you. Write the log to a file and find everything about that request:

```bash
npm start > app.log &
curl -s localhost:3000/boom -H "x-demo-org: acme"
grep PASTE_REQUEST_ID app.log
kill %1
```

You get the stack trace and the request line. The customer saw only "Internal error" and the id.

## Step 3 — blow up the cardinality

In `src/app.ts`, replace `routePath(c, -1)` with `c.req.path` and run the tests. Then imagine the metric with 200,000 monitors. Undo the change.

## Exercises

### 1. Slow requests

Log a `warn` when a request takes longer than 500 ms. Add a `/slow` route to try it out.

### 2. Tenants at the edge of their SLO

Write a script that reads `app.log` and prints the number of requests, the error share and the p95 for each organization.

::: details Hint
Filter for `msg === 'request'`, group by `orgId`, sort the durations, and take the value at position `Math.ceil(0.95 * n) - 1`. A log platform does the same with one query, and you now know why the wide line per request is so valuable.
:::

### 3. Alert on silence

`shouldPage` reacts to errors. With `total: 0` the burn rate is 0: everything looks perfect while *nothing* works. Write `isSilent(window, expectedPerMinute)` and decide when it should raise the alarm. What happens at night?

::: details Hint
Do not compare with a fixed number, but with the same time last week, or create regular traffic yourself with a synthetic check. Then silence is always suspicious.
:::

### 4. Follow a job

Extend the context by a `traceId` and pass it to a simulated background job, so that log lines from request and job can be found with one search.

## Stretch goals

- Replace the logger with `pino` and compare the speed.
- Add OpenTelemetry auto-instrumentation and send traces to a local Jaeger container.

## What you practiced

Automatic context, structured and redacted logs, bounded cardinality, and alerts that ignore blips.
