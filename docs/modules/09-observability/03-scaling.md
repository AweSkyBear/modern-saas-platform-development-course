# Scaling: find the next bottleneck

> After this lesson you can work out what will break first as you grow, and choose the cheapest measure that helps.

## Why it matters

"Will it scale?" is often asked before there are ten customers, and answered with an architecture for ten million. Meanwhile the dashboard takes two seconds, because an index is missing.

Scaling is not a property you build in once. It is a loop: **measure, find the narrowest point, widen it, measure again**. At any time there is only *one* bottleneck, and optimizing anywhere else achieves nothing.

## First some arithmetic

A SaaS with 1,000 companies of 20 people has 20,000 users. If a quarter of them are active at the busiest hour, making one request every 10 seconds, that is 500 requests per second. A few Node processes and one mid-sized Postgres manage that.

Most B2B products never leave this range. Do the calculation for your own product before you design anything.

## In this order

### 1. Do less work

By far the most effective step, and it costs nothing in operation:

- **Missing index.** `explain analyze` shows whether Postgres reads a million rows to return twenty. Look for `Seq Scan` on large tables. The extension `pg_stat_statements` lists the queries that take the most time overall.
- **N+1 queries.** A list with 40 items triggers 41 queries. Load related data with one join, or one `where id = any($1)`.
- **Too much data.** No pagination, `select *` with large JSON columns, columns that nobody displays.
- **Too many requests.** The frontend polls every 2 seconds in hidden tabs.

::: tip 🌉 Frontend bridge
N+1 is the request waterfall you know from components that each fetch their own data, only between API and database. The cure is the same: move the loading up, fetch once, distribute.
:::

### 2. Do it later

Everything the user does not wait for goes into a [job](/modules/04-async/02-background-jobs). This flattens peaks as well: the queue grows for a moment instead of requests failing.

### 3. Do it once

[Cache](/modules/04-async/01-redis) and [CDN](/modules/01-edge/03-cdn-edge), for whatever is read often and changes rarely.

### 4. Larger machine

Unspectacular and underrated. Doubling the size of the database takes a few minutes and often buys a year. Modern machines are enormous. Only when the largest one no longer suffices, or its price hurts, does it get complicated.

### 5. More machines for the API

Works easily **if the processes are stateless**: sessions, files and limits live elsewhere. A load balancer distributes requests, and *autoscaling* adds instances under load. Scale the API by CPU or by the number of parallel requests, and **workers by the age of the oldest job**.

Pay attention to connections: 20 instances with 20 connections each are 400. Put a **pooler** in front of Postgres, or adding servers will make it slower.

### 6. Read replicas

Copies of the database for reading: reports, search, exports. The catch is **replication lag**: the copy is a little behind. A user saves, the page reads from the replica, and the change is "gone". So after a write, read from the primary for a few seconds, or use replicas only where nobody notices.

### 7. Split the data

- **Partitioning**: divide one huge table by time (`checks_2026_05`). Still one database. Old months can be dropped in an instant. Very useful for Beacon's check results.
- **Specialized stores**: search engine, column store for analytics.
- **Sharding**: spread customers across several databases. In a SaaS the split is obvious, by `org_id`, and the [catalog from module 03](/modules/03-tenancy/02-tenancy-models) already tells you where each one lives.

Steps 1 to 5 take most companies further than they expect.

## Growth in a multi-tenant system

Averages mislead here, because customers differ by factors of a thousand. Your largest customer is your load test:

- Run important screens with **the data of the largest customer times ten**.
- **Limits for each tenant**, on every resource: requests, jobs, rows per query, export size.
- **Query timeouts**, so that one report does not take everybody down with it.

## Failing gracefully

At some point there will be more load than capacity. Decide in advance what is sacrificed first:

- **Timeouts everywhere**: no call without one. A slow vendor must not tie up all your processes.
- **Shed load**: a fast `503` with `Retry-After` is better than an answer after 40 seconds that nobody is waiting for any more.
- **Circuit breaker**: if a dependency keeps failing, stop calling it for a moment.
- **Degrade**: the dashboard without AI summaries is still a dashboard.

The frontend plays a part in this. Failed parts of a page show their own error with a retry, rather than taking the entire page down. And automatic retries need backoff, or your own app will finish off a struggling server.

## Load tests

Tools such as k6 or Artillery simulate users. Test a realistic **mix** instead of a single endpoint, against an environment with realistic amounts of data. Increase the load until something breaks. The aim is not a record, but the answer to two questions: *what breaks first, and at what load?*

## ▶ Walkthrough

<SequencePlayer
  title="One dashboard, three stages of growth"
  :actors="[
    { id: 'u', label: 'Users', icon: '👥' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'c', label: 'Cache', icon: '⚡' },
    { id: 'p', label: 'Primary', icon: '🐘' },
    { id: 'r', label: 'Replica', icon: '🐘' },
  ]"
  :steps="[
    { from: 'u', to: 'a', label: '100 tenants: 2 s', kind: 'error', say: 'With a hundred customers the dashboard already takes two seconds. The first idea is a cache.' },
    { from: 'a', to: 'p', label: 'explain analyze', say: 'Instead the team measures. The query reads every row of every customer, because an index is missing.' },
    { from: 'p', to: 'a', label: 'index (org_id, at): 8 ms', kind: 'res', say: 'With an index that starts with the tenant it takes eight milliseconds. No new infrastructure is needed.' },
    { from: 'u', to: 'a', label: '2,000 tenants', say: 'At two thousand customers the ninety-day chart becomes expensive, even with the index.' },
    { from: 'a', to: 'c', label: 'chart cached for 60 s', say: 'Now a cache makes sense. The value changes once per minute and is read thousands of times.' },
    { from: 'u', to: 'a', label: '10,000 tenants', say: 'At ten thousand customers, large monthly reports slow down everyone else.' },
    { from: 'a', to: 'r', label: 'reports read from replica', say: 'Reports move to a read replica. A delay of one second does not matter there.' },
    { from: 'a', to: 'p', label: 'after a write: primary', say: 'Whoever has just saved something reads from the primary, so their change is visible at once.' },
    { from: 'a', to: 'u', label: 'still one codebase', kind: 'res', say: 'A hundred times the customers, three targeted changes, no rewrite.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="dvRFHG2-uYs" title="Vertical Vs Horizontal Scaling: Key Differences You Should Know" author="ByteByteGo" />

<VideoEmbed id="-qNSXK7s7_w" title="Database Indexing Explained (with PostgreSQL)" author="Hussein Nasser" />

## ⚖️ Build or buy

Buy the ability to grow: managed Postgres whose size can be changed with a click, hosting with autoscaling. Spend your own time on indexes, queries and limits, since nobody can sell you those.

## Common pitfalls

::: warning Scaling the wrong thing
More API servers in front of an overloaded database only increase the pressure on it.
:::

::: warning Autoscaling without an upper limit
A bug in a loop, or an attack, then scales your bill. Always set a maximum and an alarm.
:::

::: warning Microservices as a performance measure
Turning a function call into a network call has never made anything faster.
:::

## Quiz

<Quiz :questions="[
  { q: 'A page takes 2 seconds with 100 customers. What do you do first?', options: ['Add Redis', 'Double the API servers', 'Measure, and check the query plan for a missing index', 'Split into microservices'], answer: 2, explain: 'With such little load it is nearly always unnecessary work, not missing capacity.' },
  { q: 'After saving, the list still shows the old value. Reads go to a replica. Why?', options: ['Replication lag: the copy is slightly behind', 'The transaction failed', 'The index is wrong', 'The browser is offline'], answer: 0, explain: 'Read from the primary for a moment after a write, or show the new value optimistically.' },
  { q: 'By which value should you scale workers?', options: ['CPU of the API', 'Number of users', 'Time of day', 'Age of the oldest waiting job'], answer: 3, explain: 'It measures what matters: how long people wait for the result.' },
  { q: 'You go from 4 to 20 API instances and everything gets slower. What is a likely cause?', options: ['Too much memory', 'Too many database connections', 'HTTP/2', 'The CDN'], answer: 1, explain: 'Each instance brings its own pool. A central pooler limits the number of real connections.' },
]" />

## Key takeaways

- **Measure first.** There is only ever one bottleneck.
- The order: **less work, later, once, larger, more, split**.
- Indexes and **N+1** solve most problems of young products.
- Stateless processes and a **pooler** make adding servers simple.
- Expect **unequal tenants**, and set limits for each.
