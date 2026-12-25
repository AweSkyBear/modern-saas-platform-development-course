# Module 02 — Backend & APIs

This is the core of the platform: the service that enforces the rules, and the contract your frontend
codes against. You have written endpoints before. This module is about the *shape* of a backend that a
team can grow for years.

## What you'll learn

- Structure a **modular monolith**, and recognize when a separate service is justified.
- Run every request through one **pipeline**: identify, authorize, validate, execute, record.
- Design **contracts** the frontend can trust: shared schemas, one error format, safe retries, cursors.
- Add **live updates** with the least machinery that works.

## Why it matters for frontend developers

Most frontend complexity around data comes from vague contracts: five error shapes, a list endpoint that
skips rows, a double-clicked button that creates two of everything. You will see how each is fixed once,
on the server, so that no component has to deal with it again.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [Modular monolith, gateway & request pipeline](/modules/02-api/01-backend-shape) | One deployable, clear modules, one path for every request |
| 2 | [API contracts the frontend can trust](/modules/02-api/02-api-contracts) | Schemas, errors, idempotency, pagination, evolution |
| 3 | [Real-time updates in a SaaS](/modules/02-api/03-realtime) | Polling, SSE and WebSockets, with tenants and many servers |
| — | [Lab: a contract-first API](/modules/02-api/lab) | One schema file shared by server and client |

## Prerequisites

- You have written a small Node.js API before.
- [Module 01](/modules/01-edge/) is helpful but not required.

## The lab

You run a small Beacon API in which the server and the typed client import the same contract. It has
problem-details errors, idempotent creates, cursor pagination and an SSE stream that resumes after a lost
connection.
