# Shared, schema or database per tenant

> After this lesson you can compare the three tenancy models by isolation, cost and daily operations, and choose one
> that you can grow out of gracefully.

## Why it matters

Sales has a big prospect. Their security team asks: "Is our data stored separately from your other customers'?" The
answer affects the deal, your hosting bill, and how every migration will run for years.

There are three classic answers. Think of housing: an apartment building, a row of terraced houses, and detached homes.

## The three models

### Pool: shared tables

All customers share the same tables. Each row carries an `org_id`.

- **Cost**: lowest. A free customer costs a few rows.
- **Operations**: simplest. One schema, one migration, one backup.
- **Isolation**: logical. It depends on every query being right, or on the database enforcing it.
- **Risk**: noisy neighbors, and a missing `where` clause.

### Bridge: a schema per tenant

One database, and each customer has a Postgres schema, a namespace with its own copy of all tables.

- **Cost**: low to medium.
- **Operations**: every migration runs once per customer. With 3,000 customers, a migration is a distributed operation
  that can stop halfway.
- **Isolation**: better by default, as `search_path` decides whose tables you see. It is still a setting your code has to
  get right.
- **Risk**: tooling and Postgres itself struggle with hundreds of thousands of tables.

### Silo: a database per tenant

Every customer has their own database, and sometimes their own complete stack.

- **Cost**: highest per customer, and mostly idle.
- **Operations**: needs automation for creation, migration, monitoring and backup.
- **Isolation**: strongest. Own credentials, own encryption key, own region, own restore.
- **Risk**: version drift, and analytics across customers become a project.

| | Pool | Schema | Database |
| --- | --- | --- | --- |
| Isolation | Logical | Namespace | Physical |
| Cost of a free customer | ~0 | Low | High |
| A migration | One run | N runs | N runs in N places |
| Restore one customer | Hard | Medium | Easy |
| Data residency per customer | No | No | Yes |
| Comfortable scale | Very many tenants | Hundreds | Tens to hundreds, or many with a specialized platform |

## The default: pool, plus a door to the silo

For nearly every new SaaS: **shared tables with row-level security**. When an enterprise customer pays for separation,
run *the same code and the same schema* in a second database for them.

This **hybrid** works only if you prepare one small thing. Resolve the database connection from the tenant, in one
place:

```ts
// One lookup decides where a tenant lives. Today it always returns the shared pool.
async function dbFor(orgId: string): Promise<Pool> {
  const { cluster } = await tenants.locate(orgId) // cached
  return pools.get(cluster)!
}
```

Keep `org_id` and the policies in the dedicated database too. It is redundant there, but you have one codebase rather
than two.

::: tip 🌉 Frontend bridge
It is the same trick as reading the API base URL from configuration instead of hard-coding it. A boring indirection
that turns a rewrite into a setting.
:::

## The catalog

As soon as tenants can live in different places, you need a **control plane**: a small database that knows every
organization, where its data is, its plan and its status. Login, sign-up and billing use it. The product data lives in
the **data plane**. Large platforms copy the whole data plane per region or per group of customers, and call each copy a
*cell*. A bad deployment then affects one cell rather than everyone.

You do not need cells on day one. It is enough to notice which tables belong to which plane: `organizations`, `users`
and `subscriptions` are control plane, `monitors` and `incidents` are data plane.

## Noisy neighbors

In a pool, one customer importing two million rows slows everyone down. Before you reach for separate databases:

1. **Rate limits per tenant** on the API.
2. **Fair queues**: limit the number of concurrent jobs for each tenant.
3. **Statement timeouts**, so no single query runs for minutes.
4. **Heavy reads elsewhere**: reports from a read replica.
5. Move the largest customer to a database of their own.

This works only when you can *see* who is noisy, so put the tenant id in your logs and traces.

## Data residency

"Our data must stay in the EU" usually means a separate regional deployment: database, file storage, backups, logs, and
also the vendors behind them. Choose the region at sign-up and treat it as permanent. Moving a customer between regions
is possible but never fun.

## ▶ Walkthrough

<SequencePlayer
  title="Hybrid tenancy: one codebase, two homes"
  :actors="[
    { id: 'c', label: 'Browser', icon: '🌐' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'k', label: 'Catalog', icon: '📒' },
    { id: 'p', label: 'Shared DB', icon: '🐘' },
    { id: 's', label: 'BigBank DB', icon: '🏦' },
  ]"
  :steps="[
    { from: 'c', to: 'a', label: 'GET /acme/monitors', say: 'A user from Acme, a normal customer, opens the monitor list.' },
    { from: 'a', to: 'k', label: 'where does acme live?', say: 'The API asks the catalog. The answer is cached, so this is rarely a real query.' },
    { from: 'k', to: 'a', label: 'cluster: shared-eu', kind: 'res', say: 'Acme lives in the shared database.' },
    { from: 'a', to: 'p', label: 'select ... (tenant acme)', say: 'The query runs there, and row level security limits it to Acme.' },
    { from: 'c', to: 'a', label: 'GET /bigbank/monitors', say: 'Now a user from BigBank, whose contract demands a separate database.' },
    { from: 'a', to: 'k', label: 'where does bigbank live?', say: 'Same question, different answer.' },
    { from: 'k', to: 'a', label: 'cluster: bigbank-eu', kind: 'res', say: 'BigBank has its own database.' },
    { from: 'a', to: 's', label: 'select ... (tenant bigbank)', say: 'The same code runs the same query against another connection. Nothing else changes.' },
    { from: 'a', to: 'c', label: '200', kind: 'res', say: 'The browser cannot tell the difference. The invoice can.' },
  ]"
/>

## Deciding

Answer in order and stop at the first yes:

1. Does a law or a signed contract demand physical separation for **all** customers (some health, finance or government
   products)? → **Database per tenant**, with automation from the start.
2. Do you have few, large, high-paying customers and no free tier? → **Database per tenant** is affordable and pleasant.
3. Everything else → **Pool with row-level security**, and hybrid for exceptions.

Schema per tenant is rarely the best answer for a new product: it has the migration cost of the silo without its strong
isolation.

## 🎬 Watch

<VideoEmbed id="hdxdhCpgYo8" title="What is Database Sharding?" author="Be A Better Dev" />

## Common pitfalls

::: warning Selling isolation you do not have
"Your data is stored separately" is a factual claim in a security questionnaire. In a pool the honest answer is
"logically separated and enforced by the database on every query", and most buyers accept it.
:::

::: warning Forking the code for one customer
A dedicated *database* is a setting. A dedicated *branch* is a second product.
:::

::: warning Forgetting the other stores
Tenancy applies to caches, search indexes, files, analytics and logs, not just to Postgres.
:::

## Quiz

<Quiz :questions="[
  { q: 'What is the best default for a new B2B SaaS with a free tier?', options: ['A database per tenant', 'A schema per tenant', 'Shared tables with an org id, enforced by the database', 'A server per tenant'], answer: 2, explain: 'It is the cheapest to run and the simplest to migrate, and row level security closes the main risk.' },
  { q: 'What is the hidden cost of a schema per tenant?', options: ['Every migration has to run, and possibly fail, once per tenant', 'It cannot use indexes', 'It needs a different language', 'It makes login impossible'], answer: 0, explain: 'With thousands of tenants, a simple column change becomes a long operation that can stop halfway.' },
  { q: 'What makes a later move to a dedicated database easy?', options: ['A separate branch for each customer', 'Storing data in JSON', 'Avoiding foreign keys', 'Resolving the connection from the tenant in a single function'], answer: 3, explain: 'With one indirection in place, the location of a tenant is data rather than code.' },
  { q: 'One customer runs a giant import and everyone slows down. What should you try first?', options: ['Give everyone their own database', 'Limit rate and concurrency per tenant', 'Rewrite the API in Go', 'Switch off imports'], answer: 1, explain: 'Fairness limits fix most noisy neighbor problems at a fraction of the cost.' },
]" />

## Key takeaways

- Three models: **pool, schema, database**, trading cost against isolation.
- Default to the **pool with row-level security**. Offer a **dedicated database** to those who pay for it.
- Prepare one function that maps **tenant → database**.
- Handle noisy neighbors with **per-tenant limits** before changing the architecture.
- Tenancy includes **caches, files, search and logs**.
