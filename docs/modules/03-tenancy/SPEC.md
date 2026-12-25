# SPEC — Module 03: Data & Multi-Tenancy

Parent: [../../../SPEC.md](../../../SPEC.md) · Authoring rules: [../../SPEC.md](../../SPEC.md) · Lab: `labs/03-tenancy`

| File | Must cover | Walkthrough |
| --- | --- | --- |
| `01-core-data-model.md` | Users/orgs/memberships, org_id everywhere, composite FKs, ids, soft delete, JSONB, indexes led by org_id | Sign-up creates the first tenant |
| `02-tenancy-models.md` | Pool/schema/database comparison, hybrid, noisy neighbor, residency, moving a tenant | Routing a request to pooled vs dedicated DB |
| `03-row-level-security.md` | Policies, FORCE, runtime role, transaction-local settings and poolers, fail closed, CI check, performance | Missing WHERE clause caught by RLS |

Lab: PGlite, RLS schema, `withTenant`, attack tests, catalog check for unprotected tables.
