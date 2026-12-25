# Module 03 — Data & Multi-Tenancy

If you take only one module from this course, take this one. Tenancy is what separates a SaaS from a web app
with a login, and a leak between two customers is the one bug that can end the company.

## What you'll learn

- Model **organizations, memberships and resources** so that billing, roles and data line up.
- Compare the three **tenancy models** (shared tables, schema per tenant, database per tenant) and pick one.
- Let **Postgres enforce isolation** with row-level security, and prove it with tests.

## Why it matters for frontend developers

The organization switcher, the `/acme/settings` URL, the "ask your admin" message: all of them mirror the data
model from this module. Once you know the model, you can tell which screens are easy and which will need a
migration.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [The core SaaS data model](/modules/03-tenancy/01-core-data-model) | Users, organizations, memberships and what hangs off them |
| 2 | [Shared, schema or database per tenant](/modules/03-tenancy/02-tenancy-models) | Cost, isolation and operations compared |
| 3 | [Enforcing isolation with row-level security](/modules/03-tenancy/03-row-level-security) | Policies, roles, pooling and pitfalls |
| — | [Lab: prove tenants cannot leak](/modules/03-tenancy/lab) | Attack a real Postgres from inside Node |

## Prerequisites

- Basic SQL: `select`, `join`, primary and foreign keys, transactions.
- [Modular monolith, gateway & request pipeline](/modules/02-api/01-backend-shape), for the request context.

## The lab

You work with a real Postgres engine that runs inside Node. The schema has row-level security, and the tests act as
an attacker: guessing ids, forgetting `where` clauses, writing into someone else's organization. Then you add a new
table, forget its policy, and see a test catch you.
