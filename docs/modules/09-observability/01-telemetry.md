# Logs, metrics, traces & error tracking

> After this lesson you can equip a platform so that the question "what happened to this customer at 14:32?" is answered in minutes.

## Why it matters

A customer writes: "Saving didn't work earlier." No URL, no time, no screenshot. You open the server log and find a million lines of `Saving...` and `Done`. You try to reproduce it, and of course it works.

In the browser you have DevTools. In production you cannot pause anything. All you will ever know is what the system **recorded at the time**. The ability to find out what went on inside from the outside is called *observability*.

## Four signals

| Signal | Answers | Example |
| --- | --- | --- |
| **Metrics** | *Is* something wrong, and since when? | Error rate rose from 0.1 to 4 percent |
| **Traces** | *Where* in the chain? | 1.8 of 2 seconds in one query |
| **Logs** | *What* exactly happened? | `limit exceeded for org_acme` |
| **Error tracking** | *Which* bug, how often, since which release? | `TypeError` in `EditMonitor.tsx`, 312 users |

A typical investigation goes from top to bottom. That works only if the signals are connected, and what connects them is the **request id** or trace id.

## Structured logs

```ts
// ❌ for humans, in one place
console.log(`User ${user.email} saved monitor in ${ms}ms`)

// ✅ for machines, then for humans
log.info('monitor saved', { monitorId, durationMs: ms })
// {"time":"…","level":"info","msg":"monitor saved","requestId":"0b9f…","orgId":"org_acme","monitorId":"mon_1","durationMs":41}
```

JSON lines can be filtered, counted and grouped. Three habits:

- **One wide line per request**, containing everything you know: route, status, duration, organization, user id, plan, version. It answers most questions on its own.
- **Context added automatically.** In Node, `AsyncLocalStorage` carries request id and organization through every `await`. Nobody has to pass them along or remember them. You will see it in the lab.
- **No secrets and as little personal data as possible.** Ids instead of email addresses, and a redaction list for `password`, `token`, `authorization` and `cookie`. Logs are read by many people and kept for a long time.

::: tip 🌉 Frontend bridge
`AsyncLocalStorage` is React Context for requests: a value set at the top is available everywhere below, without passing props.
:::

## Metrics

Metrics are numbers over time: cheap, fast, good for dashboards and alerts. For each service begin with **RED**:

- **Rate**: requests per second
- **Errors**: the share that fails
- **Duration**: how long it takes, as **percentiles**. The average hides the pain: with an average of 200 ms, one in twenty may be waiting 4 seconds. That is the p95.

Then come the values of your dependencies: open database connections, queue length and **age of the oldest job**, cache hit rate.

One trap is specific to SaaS: **cardinality**. Each combination of labels is a time series of its own. `route="/monitors/:id"` is one. `url="/monitors/8471"` is a million, and the bill follows. The same goes for `org_id` as a label. Tenant and user belong in **logs and traces**, not in metrics.

## Traces

A trace follows *one* request through all stations. Each section is a **span** with a start, an end and attributes:

```text
GET /v1/dashboard                      1,940 ms
├─ session + membership                    4 ms
├─ select monitors                        12 ms
├─ select incidents  ×40               1,810 ms   ← here
└─ render JSON                             9 ms
```

Forty nearly identical queries one after another: the famous **N+1 problem**, visible at a glance.

The standard is **OpenTelemetry (OTel)**: an open format and libraries for all languages, supported by almost every vendor. For Node, auto-instrumentation records HTTP, Postgres and Redis without changes to your code. Because the trace id travels in the `traceparent` header, a trace can begin in the browser and end
in a worker. Pass it along in the job payload.

Record *all* errors and slow requests, but only a sample of the normal ones. Otherwise tracing costs more than the servers.

## Errors and real users

An error tracker such as Sentry groups the same errors, shows how many users are affected, and connects them to a release. For the frontend you need **source maps**: upload them in the pipeline and do not serve them publicly, if you do not want your source code to be readable.

Add **real user monitoring (RUM)**: LCP, INP and CLS from real devices. Your laptop is not your customer's laptop. Together with `x-request-id` from failed responses, you can get from an error in the browser to the server's log line in one step.

## ▶ Walkthrough

<SequencePlayer
  title="From a complaint to the cause in five minutes"
  :actors="[
    { id: 'c', label: 'Customer', icon: '👩' },
    { id: 'y', label: 'You', icon: '🧑‍💻' },
    { id: 'm', label: 'Metrics', icon: '📈' },
    { id: 't', label: 'Traces', icon: '🧵' },
    { id: 'l', label: 'Logs', icon: '📜' },
  ]"
  :steps="[
    { from: 'c', to: 'y', label: 'dashboard is slow', say: 'A customer from Acme reports that the dashboard is slow. The error dialog shows a request id, and she copied it.' },
    { from: 'y', to: 'm', label: 'p95 of /dashboard?', say: 'First the metrics: is it everybody, or only her?' },
    { from: 'm', to: 'y', label: 'p95 fine, p99 up since 14:10', kind: 'res', say: 'Most requests are fast, but the slowest one percent became slower at ten past two.' },
    { from: 'y', to: 't', label: 'open trace by request id', say: 'The request id leads straight to the trace.' },
    { from: 't', to: 'y', label: '40 queries, 1.8 s', kind: 'res', say: 'It shows forty small queries in a row, one for each monitor.' },
    { from: 'y', to: 'l', label: 'same route, group by org', say: 'The logs contain the organization, so you group slow requests by customer.' },
    { from: 'l', to: 'y', label: 'only orgs with many monitors', kind: 'res', say: 'Only organizations with many monitors are affected. Acme imported forty of them today.' },
    { from: 'y', to: 'y', label: 'release of 14:08', say: 'A release two minutes earlier added the incident status for each monitor. The cause is found.' },
    { from: 'y', to: 'c', label: 'fixed, thank you', kind: 'res', say: 'One joined query replaces forty. Half an hour later the customer has an answer, and a fix.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="PmrSvsEJBUc" title="Distributed Tracing Explained | Traces, Spans & OpenTelemetry" author="Escoding" />

## ⚖️ Build or buy

Buy storage and analysis; instrument with an **open standard**. A good start is Sentry for errors and simple traces, plus the logs of your hosting provider. Later come Datadog, Honeycomb, Grafana Cloud, Axiom or others. With OpenTelemetry you can change vendors without touching the code. Running your own stack (Prometheus,
Loki, Tempo, Grafana) is free of license costs and is a system that someone must operate.

Watch the costs from the beginning. Observability can become the second-largest item after hosting. Sampling and shorter retention help more than negotiating.

## Common pitfalls

::: warning Logging and carrying on
`catch (e) { console.log(e) }` turns an error into a wrong result later. Either handle it, or let it go up to the one place that reports it.
:::

::: warning Fifty dashboards
Nobody looks at them. One page per service with RED and dependencies, and one with business numbers: sign-ups, payments, checks per minute.
:::

::: warning Metrics endpoint open to the public
`/metrics` tells competitors your traffic and attackers your routes. Keep it on the internal network.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why is <code>org_id</code> a bad label for metrics?', options: ['It is secret', 'Each value creates a new time series, which becomes expensive and slow', 'Metrics only accept numbers', 'It changes too often'], answer: 1, explain: 'High-cardinality values belong in logs and traces, which are made for them.' },
  { q: 'What does p95 = 800 ms mean?', options: ['95 requests took 800 ms', 'The average is 800 ms', 'Five percent of requests take longer than 800 ms', 'The maximum is 800 ms'], answer: 2, explain: 'Percentiles show the experience of slow requests, which an average hides.' },
  { q: 'How do you find out <em>where</em> a slow request spends its time?', options: ['With a trace', 'With the error rate', 'With uptime checks', 'With more log lines'], answer: 0, explain: 'A trace splits one request into spans with a start and a duration.' },
  { q: 'How does every log line get the request id without passing it around?', options: ['A global variable', 'The database adds it', 'It is part of the message text', 'AsyncLocalStorage carries it through all asynchronous calls'], answer: 3, explain: 'A global variable would mix up parallel requests. AsyncLocalStorage keeps them apart.' },
]" />

## Key takeaways

- **Metrics** say that something is wrong, **traces** where, **logs** what, **error tracking** which bug.
- One **request id** connects them, all the way to the browser.
- **Structured logs** with automatic context: tenant, user, route, version.
- **RED and percentiles** for each service. Tenants never as metric labels.
- Instrument with **OpenTelemetry**, and buy the rest.
