# Module 05 — Identity & Access

Who are you, and what may you do here? Two questions, two systems, and most security incidents happen where they are mixed
up. You already know what a JWT is. This module covers everything around it.

## What you'll learn

- Choose between **buying and building authentication**, and between sessions and tokens.
- Understand **enterprise SSO and SCIM** well enough to plan for them.
- Build **organizations, invitations and roles** without privilege-escalation holes.

## Why it matters for frontend developers

Login screens, organization switchers, member tables and "you don't have access" pages are usually yours. The rules behind them decide
which of them can be simple.

## Lessons

| # | Lesson | In one line |
| --- | --- | --- |
| 1 | [Authentication: build, buy & beyond JWT](/modules/05-identity/01-authentication) | Login methods, sessions, and where JWTs fit |
| 2 | [Enterprise SSO & SCIM](/modules/05-identity/02-enterprise-sso) | What "do you support Okta?" really means |
| 3 | [Organizations, invitations & RBAC](/modules/05-identity/03-authorization) | Permissions, not role names |
| — | [Lab: invitations & roles](/modules/05-identity/lab) | Try to become an owner without being invited |

## Prerequisites

- [The core SaaS data model](/modules/03-tenancy/01-core-data-model): organizations and memberships.
- Basic knowledge of cookies and JWTs.

## The lab

A small API with sessions, invitations and four roles. Its tests cover the attacks that matter: stolen invitation links, admins who promote
themselves, and the last owner leaving.
