# SPEC — Module 04: Cache, Jobs & Files

Parent: [../../../SPEC.md](../../../SPEC.md) · Authoring rules: [../../SPEC.md](../../SPEC.md) · Lab: `labs/04-async`

| File | Must cover | Walkthrough |
| --- | --- | --- |
| `01-redis.md` | Cache-aside, TTL/invalidation, stampede, sessions, rate limiting, tenant keys, when not to cache | Cache-aside with single-flight |
| `02-background-jobs.md` | What to queue, enqueue in transaction (outbox), retries/backoff/DLQ, idempotent handlers, fairness, cron, job UX | Export job with a crash |
| `03-object-storage.md` | Presigned upload, finalize step, validation, private downloads, serving domain, lifecycle/tenancy | Direct upload and processing |

Lab: PGlite job queue + single-flight cache.
