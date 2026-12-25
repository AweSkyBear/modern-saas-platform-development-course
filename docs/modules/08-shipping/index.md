# Module 08 — Shipping & Infrastructure

Building the platform is one thing. Changing it every day while customers are using it is another. This module covers the path from a merged pull request to running software, and how to keep that path boring.

## What you'll learn

- Build a **CI/CD pipeline** that people trust: fast, complete, and with one artifact for all environments.
- Choose **hosting** that fits the team, from managed platforms to Kubernetes, and keep the setup reproducible.
- Release **without downtime**, including database changes, and get back quickly when something goes wrong.

## Why it matters for frontend developers

A frontend deploy replaces static files. A backend deploy replaces running processes that share a database with the version before. Most "it worked on staging" stories begin with that difference.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [CI/CD pipelines](/modules/08-shipping/01-cicd) | From commit to production, step by step |
| 2 | [Cloud infrastructure & containers](/modules/08-shipping/02-cloud-infrastructure) | What runs where, and who operates it |
| 3 | [Safe releases & zero-downtime migrations](/modules/08-shipping/03-safe-releases) | Expand, migrate, contract |
| — | [Lab: a migration safety gate](/modules/08-shipping/lab) | Let CI refuse dangerous SQL |

## Prerequisites

- Git and pull requests.
- [Entitlements & feature flags](/modules/06-billing/04-entitlements-flags) for rollouts.

## The lab

You use and extend a small linter that reads SQL migrations and fails the build when one would break the running version or lock a busy table, together with a percentage rollout function, a Dockerfile and a workflow template.
