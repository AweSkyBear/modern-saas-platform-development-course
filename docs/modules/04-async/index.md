# Module 04 — Cache, Jobs & Files

Postgres is the source of truth, but it should not do everything. This module covers the three helpers that nearly
every platform grows: a fast store for temporary data, a place for slow work, and a place for big files.

## What you'll learn

- Use **Redis** for caching, sessions and rate limits, and know when you do not need it.
- Move slow and unreliable work into **background jobs** with retries, idempotency and fairness.
- Let browsers upload straight to **object storage**, safely.

## Why it matters for frontend developers

Each of these shows up as a UI pattern. Jobs give you "We're preparing your export". Rate limits give you `429`.
Presigned uploads give you a real progress bar. Knowing the backend half tells you which states the UI has to
handle.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [Redis: caching, sessions & rate limits](/modules/04-async/01-redis) | Fast, shared, temporary |
| 2 | [Background workers & queues](/modules/04-async/02-background-jobs) | Do it later, do it again, do it once |
| 3 | [Object storage & file uploads](/modules/04-async/03-object-storage) | Presigned URLs, processing, private downloads |
| — | [Lab: a job queue with retries](/modules/04-async/lab) | A queue in one Postgres table, plus a cache |

## Prerequisites

- [The core SaaS data model](/modules/03-tenancy/01-core-data-model).
- Transactions: you know what commit and rollback do.

## The lab

You read and extend a job queue of about 90 lines built on Postgres, with leases, exponential backoff, a dead-letter
state and deduplication, next to a cache that prevents stampedes.
