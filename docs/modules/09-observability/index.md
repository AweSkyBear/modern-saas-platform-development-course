# Module 09 — Observability & Scaling

The platform is running. Now you want to know how it is doing, be told before customers call, and see the next bottleneck before it arrives.

## What you'll learn

- Collect **logs, metrics, traces and errors** that answer questions you did not think of in advance.
- Define **SLOs**, alert on what users feel, and handle **incidents** calmly.
- **Scale** in the right order: measure, fix, cache, then add machines.

## Why it matters for frontend developers

"The page is slow" lands on your desk first. With a trace you see within a minute whether it is the bundle, the network, the API or a query. And because the frontend is the only place that knows what users really experience, part of the measuring is your job.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [Logs, metrics, traces & error tracking](/modules/09-observability/01-telemetry) | Four signals, one request id |
| 2 | [SLOs, alerting & incidents](/modules/09-observability/02-slos-incidents) | When to wake someone up, and what they do then |
| 3 | [Scaling: find the next bottleneck](/modules/09-observability/03-scaling) | Usually the database, usually an index |
| — | [Lab: per-tenant telemetry](/modules/09-observability/lab) | Context that follows every request |

## Prerequisites

- [Modular monolith, gateway & request pipeline](/modules/02-api/01-backend-shape).
- [Redis](/modules/04-async/01-redis) for the scaling lesson.

## The lab

An API in which every log line automatically carries request id and tenant, with metrics in Prometheus format and an alert rule that ignores short blips.
