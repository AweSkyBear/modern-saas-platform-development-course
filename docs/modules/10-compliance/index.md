# Module 10 — Security & Compliance

Business customers entrust you with their data, and at some point they send a spreadsheet with 200 questions to find out whether they should. This module is about giving good answers, and about making them true.

## What you'll learn

- Set up a **security baseline** that stops the common attacks on a SaaS.
- Record **who did what** in an audit log that customers and auditors can rely on.
- Translate **SOC 2, ISO 27001 and GDPR** into engineering work.

## Why it matters for frontend developers

XSS, CSRF, dependencies, data in URLs: much of the attack surface is in your code. And the security page, the audit log viewer and the "export my data" button are features someone has to build.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [The SaaS security baseline](/modules/10-compliance/01-security-baseline) | The 20 percent that prevents most incidents |
| 2 | [Audit logging](/modules/10-compliance/02-audit-logging) | An honest memory |
| 3 | [SOC 2, ISO 27001 & GDPR for developers](/modules/10-compliance/03-compliance) | What auditors want, in developer terms |
| — | [Lab: a tamper-evident audit log](/modules/10-compliance/lab) | Hash chains, and forgetting people |

## Prerequisites

- [Module 03](/modules/03-tenancy/) and [Module 05](/modules/05-identity/): isolation and identity are the core of SaaS security.

## The lab

An audit log in Postgres that refuses changes, notices manipulation, and can still erase a person when the law demands it.

::: warning Not legal advice
Laws and standards are described here as an engineer needs to understand them. For decisions about your company, ask a lawyer or an auditor.
:::
