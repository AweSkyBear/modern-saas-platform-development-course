# Lab: prove tenants cannot leak

**Goal:** see row-level security stop real mistakes in a real Postgres, then extend the schema without opening a hole.

<LabLink lab="03-tenancy" />

**Time:** about 60 minutes. **Infrastructure:** none. Postgres runs inside Node through PGlite.

## What is in the box

| File | What it does |
| --- | --- |
| `src/schema.ts` | Tables, composite foreign key, policies, and the `app_user` role |
| `src/db.ts` | `withTenant()`, and `unprotectedTables()` for CI |
| `src/server.ts` | Two tenants behind one endpoint that has **no `where` clause** |
| `test/isolation.test.ts` | Eight attacks |

## Step 1 — run it

```bash
cd labs/03-tenancy
npm install
npm test
npm run dev
```

Open `http://localhost:3000/acme/monitors` and `http://localhost:3000/globex/monitors`. Then read the handler in
`src/server.ts`: the query is `select name, url from monitors`, without a filter.

## Step 2 — remove the protections one by one

Change `src/schema.ts` or `src/db.ts`, run `npm test`, note what fails, and undo the change.

| Change | What you should see |
| --- | --- |
| Delete the `create policy … on monitors` line | Everything is denied: RLS without a policy lets nothing through |
| Remove `set local role app_user` in `withTenant` | Leaks everywhere: the connection is a superuser, which ignores policies |
| Change the last argument of `set_config` from `true` to `false` | The tests "forgetting the tenant" and "does not leak into the next transaction" fail |
| Remove `with check (…)` from a policy | Nothing fails. Can you find out why? |

::: details About the last one
When `with check` is missing, Postgres uses the `using` expression for writes too. Writing it out makes the intention
visible, and allows the two to differ later.
:::

## Step 3 — forget a policy

Add a table to `schema.ts` with an `org_id` column and no policy. Run the tests. `unprotectedTables` finds it by asking
the Postgres catalog, so nobody needs to remember anything.

## Exercises

### 1. Add status page subscribers

Create a `subscribers` table (`org_id`, `email`, unique per organization) with a policy and grants. Write three tests:
both tenants can have the same email address, neither sees the other's, and an insert for the other tenant fails.

::: details Solution
```sql
create table subscribers (
  id     uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  email  text not null,
  unique (org_id, email)
);
alter table subscribers enable row level security;
alter table subscribers force  row level security;
create policy tenant_isolation on subscribers
  using (org_id = current_org()) with check (org_id = current_org());
grant select, insert, delete on subscribers to app_user;
```
:::

### 2. Close the last gap

`app_user` can read every row of `organizations`. Prove it with a test, then restrict it to the current organization.

::: details Hint
The tenant column of this table is `id`, not `org_id`, so the policy is `using (id = current_org())`. For the same reason
`unprotectedTables` does not notice it. How would you extend the check?
:::

### 3. Offboard a customer

Write `exportTenant(orgId)`, which returns all their rows as JSON, and `deleteTenant(orgId)`. Which tables would a
hard-coded list miss next year?

::: details Hint
Query the catalog for all tables with an `org_id` column, as `unprotectedTables` does. Export inside `withTenant`, so that
RLS guarantees the export contains only that customer.
:::

## Stretch goals

- Run the same schema on a real Postgres with `pg` and a connection pool of size 1, and repeat the `set_config(…, false)`
  experiment through the API.
- Insert 200,000 rows for 1,000 tenants and compare `explain analyze` with and without the `(org_id, created_at)` index.

## What you practiced

Policies, runtime roles, transaction-local context, composite foreign keys, and testing isolation as an attacker.
