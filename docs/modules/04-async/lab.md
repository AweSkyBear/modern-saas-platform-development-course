# Lab: a job queue with retries

**Goal:** understand a job queue by reading one that fits on two screens, then use it to build something people wait for.

<LabLink lab="04-async" />

**Time:** about 60 minutes. **Infrastructure:** none. Postgres runs inside Node.

## What is in the box

| File | What it does |
| --- | --- |
| `src/queue.ts` | `enqueue`, `claim`, `backoffMs`, `runOne`: the whole queue |
| `src/cache.ts` | Cache-aside with TTL and single-flight, and `tenantKey()` |
| `src/server.ts` | An API that accepts reports, plus a worker whose handler fails 40 percent of the time |
| `test/async.test.ts` | Eight tests, including crash recovery and rollback |

## Step 1 — run it

```bash
cd labs/04-async
npm install
npm test
npm run dev
```

```bash
curl -s -X POST localhost:3000/reports
# {"id":1,"statusUrl":"/jobs/1"}
curl -s localhost:3000/jobs/1
```

Create five or six reports and keep asking for their status. Some need more than one attempt: `attempts` increases and
`last_error` explains why.

## Step 2 — read `claim()`

It is one SQL statement, and every line has a purpose:

- `status = 'queued' and run_at <= now` finds jobs that are due, including retries whose waiting time is over.
- `status = 'running' and locked_until < now` finds jobs whose worker disappeared.
- `for update skip locked` makes two workers pick different jobs rather than wait for each other.
- `attempts = attempts + 1` happens at the *claim*, not at the end. A job that kills its worker every time still runs out of attempts
  one day.

::: warning About that last point
Look closely: `claim` does not check `max_attempts`. A job that crashes the whole process is claimed again forever. Exercise 1 fixes
this.
:::

PGlite has one connection, so you cannot see two workers compete here. The SQL is the same on a Postgres server, where they would.

## Exercises

### 1. Bury poison jobs

Make sure a job whose worker keeps dying is marked `dead` after `max_attempts`.

::: details Solution
Run this before claiming:

```sql
update jobs set status = 'dead', last_error = 'worker lost'
where status = 'running' and locked_until < $1 and attempts >= max_attempts;
```

In the test, claim the job repeatedly with a clock that moves past the lease, and never complete it.
:::

### 2. Fairness

Enqueue 100 jobs for `acme`, then one for `globex`. How long does Globex wait? Allow at most two running jobs per organization.

::: details Hint
Add a condition to the inner `select`:

```sql
and (select count(*) from jobs r
     where r.org_id = jobs.org_id and r.status = 'running' and r.locked_until >= $1) < 2
```

It is approximate under heavy concurrency, which is good enough for fairness.
:::

### 3. Extend the lease

A job that takes longer than 30 seconds is claimed by a second worker *while the first is still working*. Add a heartbeat that extends
`locked_until` every ten seconds while the handler runs.

::: details Hint
Use `setInterval` around `await handler(job)` and clear it in `finally`. Also think about what the first worker should do if it finds that it
has lost the lease.
:::

### 4. Build the UI

Write a small page with a "Create report" button that shows *queued*, *running*, *done* and *failed* states. What should the user see when a job
is on its third attempt?

## Stretch goals

- Add scheduled jobs: a daily digest per organization with the dedupe key `digest:<org>:<date>`.
- Replace the `Map` in `cache.ts` with Redis. Single-flight still works within one process. What would it take across processes?

## What you practiced

Leases, retries with jitter, dead-lettering, transactional enqueueing, deduplication, and stampede protection.
