# Background workers & queues

> After this lesson you can move slow work out of the request, make it survive crashes, and design the UI for it.

## Why it matters

"Export all incidents as PDF" takes forty seconds. If the request does the work, the proxy gives up after thirty, the user
presses the button again, and now it runs twice. If the process restarts for a deploy, it is gone without a trace.

Rule of thumb: if work is **slow**, **can fail for reasons outside your control**, or **can wait**, it does not belong in the
request.

| In the request | In a job |
| --- | --- |
| Validate, authorize, write to the database | Email, webhooks, push |
| Read data | Reports, exports, imports |
| | Image processing, AI calls |
| | Syncing with billing, CRM, analytics |

## How a queue works

A **producer** adds a job, a small record like `{ kind: 'report.generate', orgId, month }`. A **worker**, a separate process,
claims it, does the work, and marks it as done. If the worker dies, the claim expires and another worker takes over.

Put ids in the payload, not whole objects. The job may run minutes later, and it should read the *current* data.

::: tip 🌉 Frontend bridge
The event loop already works like this: do not block, queue the callback, carry on. A job queue is that idea with
durability. The "callback" survives a restart and can run on another machine.
:::

## The dual-write problem

This code has a bug:

```ts
await db.insert(incident)
await queue.add('notify', { incidentId })   // the process crashes right before this line
```

The incident exists, but nobody is ever notified. Swap the lines and you may notify about an incident that was rolled back.
Two systems cannot commit together.

The simplest cure is a **queue inside Postgres**: insert the job in the same transaction as the business data. Both happen or
neither does.

```ts
await db.transaction(async (tx) => {
  await tx.insert(incident)
  await tx.enqueue('notify', { incidentId })
})
```

If your queue lives elsewhere (Redis, SQS), write the message to an `outbox` table in the transaction, and let a small relay
process forward it. This is the **transactional outbox** pattern.

## Jobs run at least once

A worker sends the email, then crashes before marking the job as done. The job runs again. No queue can prevent this, since "do
it" and "record that it is done" are two steps. So plan for **at-least-once** execution and make handlers **idempotent**:

- Check first: does this report already exist?
- Use unique constraints: `unique (incident_id, channel)` on sent notifications.
- Pass an idempotency key to the vendor. Payment and email APIs generally accept one.

## When a job fails

Retry with **exponential backoff and jitter**: after about 1, 2, 4, 8 seconds and so on, each multiplied by a random factor. The
growth gives a struggling service room to recover, and the randomness keeps a thousand jobs from retrying in the same second.

Do not retry what cannot succeed. A `503` is worth another try, a `400` is not.

After the last attempt, the job goes to a **dead-letter** state where a person can inspect and replay it. An alert on that number
is worth more than most dashboards: *dead jobs are promises you broke*.

## Fairness between tenants

One customer imports 50,000 contacts. Everybody else's password reset emails now wait behind them. Two measures solve most of
this:

- **Separate queues by urgency**: `critical` for login emails, `default`, and `bulk` for imports, each with its own workers.
- **A limit per tenant**: at most five running jobs per organization.

## Scheduled work

Daily digests, trial reminders and cleanups need a schedule. With more than one server, a `setInterval` or an in-process cron
runs once *per server*. Let a scheduler enqueue a job with a **dedupe key** such as `digest:org_1:2026-03-14`, so that it does not
matter if two servers try.

For processes with several steps and long pauses ("wait three days, then send a reminder unless they upgraded"), look at **durable
workflow** tools like Temporal, Inngest or Trigger.dev. They remember where a function stopped.

## The UI for asynchronous work

The API answers `202 Accepted` with a place to ask for progress:

```http
HTTP/1.1 202 Accepted
Location: /v1/exports/exp_42
{ "id": "exp_42", "status": "queued" }
```

Design these states: *queued*, *running* (with progress if you know it), *done* (with the link), *failed* (with what to do next).
Let people leave the page. A long export should end in a notification or an email, not in a tab they have to keep open.

## ▶ Walkthrough

<SequencePlayer
  title="An export that survives a crash"
  :actors="[
    { id: 'u', label: 'Browser', icon: '🌐' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
    { id: 'w', label: 'Workers', icon: '⚙️' },
  ]"
  :steps="[
    { from: 'u', to: 'a', label: 'POST /exports', say: 'The user asks for an export.' },
    { from: 'a', to: 'd', label: 'insert export + job', say: 'The API records the export and its job in one transaction.' },
    { from: 'a', to: 'u', label: '202 status: queued', kind: 'res', say: 'It answers within milliseconds. The user can keep working.' },
    { from: 'w', to: 'd', label: 'claim job, lease 30 s', say: 'A worker claims the job. The claim is a lease that expires on its own.' },
    { from: 'w', to: 'w', label: 'crash during a deploy', kind: 'error', say: 'Halfway through, the machine is replaced by a deployment. Nobody marks the job as failed.' },
    { from: 'w', to: 'd', label: 'lease expired: claim again', say: 'After thirty seconds the lease runs out, and another worker claims the same job. This is attempt two.' },
    { from: 'w', to: 'w', label: 'already uploaded? no: build it', say: 'The handler is idempotent. It checks whether the file exists before it does the work again.' },
    { from: 'w', to: 'd', label: 'done + file key', say: 'It stores the result and marks the job as done.' },
    { from: 'a', to: 'u', label: 'event: export.ready', kind: 'event', say: 'The browser gets a hint over the live channel and shows the download link. The user never noticed the crash.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="oUJbuFMyBDk" title="What is a MESSAGE QUEUE and Where is it used?" author="Gaurav Sen" />

## ⚖️ Build or buy

| Option | Choose it when |
| --- | --- |
| **Postgres queue** (pg-boss, Graphile Worker) | Default. Transactional, no new infrastructure, plenty for most products. |
| **Redis queue** (BullMQ) | You already run Redis, or need very high throughput and rich features |
| **Cloud queue** (SQS, Pub/Sub) | You are deep in one cloud, or services in several languages share it |
| **Workflow platform** | Multi-step processes that last days |
| **Kafka** | Event streams with many independent consumers. Not a job queue. |

Use a library. Writing a queue yourself, as in the lab, is for understanding it.

## Common pitfalls

::: warning Fire and forget
`sendEmail().catch(() => {})` after the response is not a background job. On serverless hosts it may not even run, because the
process is frozen once the response has been sent.
:::

::: warning Worker and API deployed at different moments
For a few minutes the new API creates jobs that an old worker does not understand, or the reverse. Change payloads the way you
change an API: add first, remove later.
:::

::: warning Losing the tenant
A job has no session. Put `orgId` into every payload, and let the worker enter `withTenant` before it touches data.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why insert the job in the same transaction as the data?', options: ['It is faster', 'So that either both exist or neither does', 'Queues require it', 'To keep the order of jobs'], answer: 1, explain: 'It avoids the dual-write problem: data without its follow-up work, or work for data that was rolled back.' },
  { q: 'A job sent an email and then crashed before it was marked as done. What happens?', options: ['Nothing, it is finished', 'The queue detects it', 'The email is recalled', 'It runs again, so the handler must be idempotent'], answer: 3, explain: 'Delivery is at least once. A unique constraint or an idempotency key stops the duplicate.' },
  { q: 'What does jitter do?', options: ['Spreads retries over time so they do not arrive all at once', 'Encrypts the payload', 'Skips failed jobs', 'Orders jobs by tenant'], answer: 0, explain: 'Without randomness, everything that failed together retries together and knocks the service over again.' },
  { q: 'Which response fits a request that starts a long export?', options: ['200 after 40 seconds', '204 with no further information', '202 with a status URL', '500 with a retry hint'], answer: 2, explain: '202 means accepted but not finished. The client can poll the URL or wait for an event.' },
]" />

## Key takeaways

- Slow, unreliable or deferrable work goes into **jobs**.
- Enqueue **in the transaction**, or use an outbox.
- Expect **at-least-once**, and make handlers idempotent.
- Retry with **backoff and jitter**, then **dead-letter** and alert.
- Protect tenants from each other with **priorities and limits**.
