# Enforcing isolation with row-level security

> After this lesson you can make Postgres refuse cross-tenant access, even when the application code is wrong.

## Why it matters

Your codebase has 300 queries. Each needs `where org_id = $1`. A tired developer writes number 301 without it, review
misses it, the tests pass because the test database has a single customer, and on Monday Globex sees Acme's incidents.

Asking people to be careful is not a security control. **Row-level security (RLS)** moves the rule into the database,
where it applies to every query, including the wrong ones.

## How it works

You attach a **policy** to a table. Postgres adds its condition to every statement automatically:

```sql
alter table monitors enable row level security;
alter table monitors force  row level security;

create policy tenant_isolation on monitors
  using      (org_id = current_setting('app.org_id', true)::uuid)   -- which rows you can see
  with check (org_id = current_setting('app.org_id', true)::uuid);  -- which rows you can write
```

For each request the application says who the tenant is:

```sql
begin;
set local role app_user;
select set_config('app.org_id', '7f3a…', true);  -- true = only for this transaction
select * from monitors;                           -- only this tenant's rows
commit;
```

`select * from monitors` now behaves as if the `where` clause were there. An `insert` with another tenant's id fails
with an error. And if the setting is missing, the comparison yields `null`, no row matches, and you see **nothing**. That
is *failing closed*, exactly what you want.

::: tip 🌉 Frontend bridge
It is like a context provider for the database. Instead of passing `orgId` through thirty functions and hoping that each
one uses it, you set it once at the top and everything below is scoped.
:::

## Four details that decide whether it works

### 1. The application must not be a superuser

Superusers and roles with `BYPASSRLS` skip all policies, silently. Table **owners** skip them too, unless you add
`force row level security`. Many tutorials connect as `postgres`, turn on RLS, and are protected by nothing.

Use two roles: an owner that runs migrations, and a runtime role (`app_user`) that has only the grants it needs.

### 2. The setting must be local to the transaction

Connections are pooled and reused. `set app.org_id = …` without `local` stays on the connection, and the *next* request,
from another customer, inherits it. That turns your isolation feature into a leak.

Always use `set local`, or `set_config(…, true)`, inside a transaction. This also works with poolers such as PgBouncer in
transaction mode.

### 3. There is only one door

Wrap it in a function and make that the only way to reach the database:

```ts
export function withTenant<T>(orgId: string, fn: (tx: Tx) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.exec('set local role app_user')
    await tx.query(`select set_config('app.org_id', $1, true)`, [orgId])
    return fn(tx)
  })
}
```

`orgId` comes from the verified request context, never from user input. RLS trusts whatever you put in the setting, so a
handler that takes `orgId` from the URL without checking membership walks right through it.

### 4. New tables are included

The policy you forget is on the table you add next month. Let CI ask Postgres itself:

```sql
select c.relname from pg_class c
join pg_attribute a on a.attrelid = c.oid and a.attname = 'org_id'
where c.relkind = 'r' and not (c.relrowsecurity and c.relforcerowsecurity);
-- must return zero rows
```

Two more traps: a **view** runs with the rights of its owner unless you create it `with (security_invoker = true)`, and
**foreign key checks** ignore policies, which is why the composite keys from lesson 1 still matter.

## Keep the where clause anyway?

Many teams keep `where org_id = $1` in the queries and treat RLS as the safety net. It makes the intention visible and
helps the planner. Either style is fine. What counts is that the *net* does not depend on the *habit*.

## Performance

A policy is just one more condition. With indexes that begin with `org_id` the cost is negligible. It becomes slow when
the policy itself runs a subquery for every row, such as "is this user a member of the org of this row?". Decide
membership once in the application, and keep the policy a plain comparison.

## Code that needs to see everything

Some work crosses tenants: billing sync, the job worker, internal admin tools, analytics. Give these their own path with
a deliberate name, `asSystem()`, so that it is easy to find in reviews. Where possible, the system path only finds
*which* tenants have work, and then enters `withTenant` for each one.

Support access deserves the same care. An employee looking into a customer's account should have a reason, a time limit
and an audit entry.

## ▶ Walkthrough

<SequencePlayer
  title="A forgotten WHERE clause, with and without RLS"
  :actors="[
    { id: 'g', label: 'Gus (Globex)', icon: '👨' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
  ]"
  :steps="[
    { from: 'g', to: 'a', label: 'GET /globex/export', say: 'Gus uses a brand new export feature. The developer forgot to filter by tenant.' },
    { from: 'a', to: 'd', label: 'select * from monitors', say: 'Without row level security, this query means exactly what it says.' },
    { from: 'd', to: 'a', label: 'rows of ALL customers', kind: 'error', say: 'Postgres returns the rows of every customer.' },
    { from: 'a', to: 'g', label: 'CSV with Acme data', kind: 'error', say: 'Gus downloads the data of other companies. You now have an incident to report.' },
    { label: 'the same bug, with RLS', over: ['g', 'd'], kind: 'note', say: 'Now the same mistake with row level security in place.' },
    { from: 'a', to: 'd', label: 'begin; role app_user; org = globex', say: 'The request pipeline opens a transaction, switches to the restricted role, and sets the tenant from the session.' },
    { from: 'a', to: 'd', label: 'select * from monitors', say: 'The same careless query arrives.' },
    { from: 'd', to: 'd', label: 'add policy: org_id = globex', say: 'Postgres adds the policy condition on its own.' },
    { from: 'd', to: 'a', label: 'Globex rows only', kind: 'res', say: 'Only the rows that belong to Globex come back. The bug is still a bug, but not a breach.' },
    { from: 'a', to: 'd', label: 'commit: setting is gone', say: 'When the transaction ends the setting disappears, so the next request on this connection starts clean.' },
  ]"
/>

## Test it like an attacker

Isolation needs tests with **at least two tenants**. For every resource:

- Read, update and delete an id that belongs to the other tenant. Expect `404`.
- Create something that refers to the other tenant's object. Expect a failure.
- Run a query without any tenant set. Expect zero rows.

Write this as one parameterized test over all routes. It takes a day, and it is the most valuable day of the quarter.

## ⚖️ Build or buy

RLS is part of Postgres and costs nothing. Supabase builds its whole model on it, with the browser talking to the database
almost directly, which makes correct policies *the* security boundary rather than the net. On databases without RLS, such
as MySQL, use a data-access layer that adds the filter, and invest more in the tests.

## Common pitfalls

::: warning Testing as the owner
If your tests connect as the owner or a superuser without switching roles, they pass while production, or worse, only
production, behaves differently. Test through the same `withTenant` that the application uses.
:::

::: warning Caching below the policy
A cache key without the tenant bypasses all of this. See [Redis](/modules/04-async/01-redis).
:::

## Quiz

<Quiz :questions="[
  { q: 'RLS is enabled, yet the app still sees all rows. What is the most likely cause?', options: ['The table is too large', 'The index is missing', 'The policy needs a restart', 'The app connects as the table owner or a superuser'], answer: 3, explain: 'Superusers always bypass policies, and owners do unless FORCE is set. Use a restricted runtime role.' },
  { q: 'Why must the tenant setting be transaction-local?', options: ['Pooled connections are reused, so a session setting would carry over to another customer', 'Postgres has no session settings', 'It is faster', 'Policies only run in transactions'], answer: 0, explain: 'A leftover setting on a reused connection gives the next request the wrong tenant.' },
  { q: 'What happens when the code forgets to set the tenant?', options: ['All rows are visible', 'Postgres crashes', 'No rows match: it fails closed', 'The last tenant is used'], answer: 2, explain: 'Comparing with null is never true, so nothing is visible. A blank page is a much better bug than a leak.' },
  { q: 'Which mistake does RLS <strong>not</strong> protect against?', options: ['A missing where clause', 'Setting the tenant from an unverified URL parameter', 'Inserting a row for another tenant', 'Guessing an id of another tenant'], answer: 1, explain: 'RLS trusts the setting. The application still has to verify that the user is a member of that organization.' },
]" />

## Key takeaways

- RLS makes the **database** add the tenant filter to every query.
- Use a **restricted role**, `force`, and **transaction-local** settings, or it protects nothing.
- One door, `withTenant()`, fed from the **verified** context.
- Let **CI find** tables without a policy.
- Test with **two tenants** and the mindset of an attacker.
