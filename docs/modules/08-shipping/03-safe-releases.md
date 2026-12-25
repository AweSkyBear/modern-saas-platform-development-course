# Safe releases & zero-downtime migrations

> After this lesson you can release at three in the afternoon, change the database under a running system, and go back if you were wrong.

## Why it matters

A harmless pull request renames `url` to `target_url`. Migration, code, tests: all green. During the deploy every request fails for ninety seconds. Why?

Because **two versions run at the same time**. The migration has renamed the column, while three of four servers still run the old code and ask for `url`.

On the frontend you know this from the other direction: an old tab calls the new API. On the backend, during every deployment, old code meets the new database.

## Ways to roll out

| Strategy | How it works | Good for |
| --- | --- | --- |
| **Rolling** | Replace servers one by one | The default everywhere |
| **Blue-green** | Second complete environment, then switch traffic | Instant way back |
| **Canary** | New version gets 1%, 10%, 50%… while metrics are watched | Much traffic, high risk |

All three have a phase in which both versions are active. **Neighboring versions must be compatible.** Everything else in this lesson follows from this rule.

## Starting and stopping cleanly

A rolling deployment stops processes. Without preparation, running requests are cut off. The sequence on `SIGTERM`:

1. Report "not ready", so the balancer sends nothing new.
2. Wait a few seconds until that has taken effect.
3. Finish running requests, and end SSE streams so that clients reconnect.
4. Close database connections and exit, after 30 seconds at the latest.

For starting there is a second signal, the **readiness check**: it succeeds only when configuration, database and everything else are available. It is separate from the **liveness check**, which only asks "is the process stuck?". Never let liveness depend on the database. Otherwise a short database
outage restarts all your servers as well.

## Expand, migrate, contract

You change the schema in small steps, each of which works with the code before *and* after it. Renaming `url` to `target_url`:

| Step | Database | Code |
| --- | --- | --- |
| 1. **Expand** | Add `target_url`, empty and optional | Old code notices nothing |
| 2. Write both | | Writes `url` and `target_url`, reads `url` |
| 3. **Migrate** | Copy old rows in batches | |
| 4. Read new | | Reads `target_url`, still writes both |
| 5. Write new only | | `url` is no longer used |
| 6. **Contract** | Drop `url` | |

Six steps for a rename? Yes. That is why the first question should be "do we need to rename it?". Often it is enough to give the field a better name in the code and leave the column alone.

For *additions*, by far the most common case, a single step is enough: add column, deploy code.

::: tip 🌉 Frontend bridge
It is how you change a prop in a design system: introduce the new one, support both, move the callers over, remove the old one in the next major version. The callers here are the servers that are still running.
:::

## Locks: the second trap

Even a compatible change can stop everything if it locks a large table. While `alter table` waits for its lock, *all queries after it wait too*.

| Dangerous on large tables | Instead |
| --- | --- |
| `create index` | `create index concurrently` |
| `add constraint … check/foreign key` | `… not valid`, later `validate constraint` |
| `alter column … type` | New column, copy, switch |
| `update` of all rows in one go | Batches of a few thousand, with pauses |
| Waiting for a lock forever | `set lock_timeout = '3s'`, then try again |

Adding a column with a constant default has been fast since Postgres 11.

**Backfills are jobs, not migrations.** A migration that runs for forty minutes blocks the deployment. A job works in batches, can be paused, and continues where it stopped.

## Order and automation

- Migrations run as **their own step before** the new code starts, exactly once, and not in every server at start-up.
- They are plain, numbered files in the repository. The database remembers which have run.
- Only forwards. An automatic "down" migration after a failure often destroys data. If something is wrong, write another migration.
- A check in CI refuses dangerous SQL. You build it in the lab.

## The way back

Things go wrong. What matters is how fast you are back:

1. **Flag off**: seconds. The most important reason for release flags.
2. **Deploy the previous image**: minutes. It works only if the database is still compatible, which is precisely what expand/contract guarantees.
3. **Fix forward**: when data has already changed.

Decide *before* the release what you would do, and which number would make you do it. "If errors exceed 1 percent, we switch the flag off" saves a debate at the wrong moment.

**Deploying is not releasing.** The code goes to production switched off, and later you turn on the feature: first for your own organization, then 5 percent, then everyone. The deployment becomes technical routine, and the release a decision by product.

## ▶ Walkthrough

<SequencePlayer
  title="Renaming a column without anyone noticing"
  :actors="[
    { id: 'p', label: 'Pipeline', icon: '🚀' },
    { id: 'o', label: 'Old servers', icon: '🖥️' },
    { id: 'n', label: 'New servers', icon: '✨' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
  ]"
  :steps="[
    { from: 'p', to: 'd', label: 'rename url to target_url', kind: 'error', say: 'First the wrong way. The migration renames the column in one step.' },
    { from: 'o', to: 'd', label: 'select url: does not exist', kind: 'error', say: 'The old servers are still running and ask for a column that is gone. Every request fails.' },
    { label: 'now with expand and contract', over: ['p', 'd'], kind: 'note', say: 'Now the same goal in small, compatible steps.' },
    { from: 'p', to: 'd', label: 'add column target_url', say: 'Expand: a new, optional column. The old code simply does not see it.' },
    { from: 'n', to: 'd', label: 'write both, read url', say: 'The next release writes both columns. Old and new servers can work side by side.' },
    { from: 'p', to: 'd', label: 'job: copy in batches', say: 'A background job fills in the older rows, a few thousand at a time.' },
    { from: 'n', to: 'd', label: 'read target_url', say: 'When everything is copied, a release reads the new column. If something is wrong, the previous version still works.' },
    { from: 'n', to: 'd', label: 'write target_url only', say: 'One more release stops using the old column.' },
    { from: 'p', to: 'd', label: 'drop column url', say: 'Contract: days later, when nobody needs it any more, the old column goes away.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="x2e6pIBLKzw" title="Day 18/40 - Kubernetes Health Probes Explained | Liveness vs Readiness Probes" author="Tech Tutorials with Piyush" />

## Common pitfalls

::: warning Migration and code in a single pull request
They cannot go live at the same instant. Separate them, or make sure that each works without the other.
:::

::: warning "It was fast on staging"
Staging has 500 rows, production has 80 million. Ask of each migration which lock it takes and for how long.
:::

::: warning New enum values and old code
The new version stores `status = 'paused'`, and the old one throws on it. Old readers need to tolerate unknown values *before* the first is written.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why does renaming a column in one step cause errors?', options: ['Postgres forbids it', 'Old servers still use the previous name while the deployment is running', 'Indexes are lost', 'The ORM caches the schema'], answer: 1, explain: 'During each rollout two versions of the code share one database.' },
  { q: 'What does <code>create index concurrently</code> do?', options: ['It builds the index without blocking writes', 'It creates several indexes', 'It uses more CPU cores', 'It runs in the next transaction'], answer: 0, explain: 'It takes longer, but the table stays usable. It cannot run inside a transaction.' },
  { q: 'A migration needs to update 80 million rows. What is the best way?', options: ['One large update in the migration', 'At night, in one go', 'By hand', 'A job that works in small batches'], answer: 3, explain: 'Batches hold locks only briefly, can be paused, and do not hold up the deployment.' },
  { q: 'What is the fastest way back when a new feature causes trouble?', options: ['Restore the backup', 'A down migration', 'Switch off its feature flag', 'Wait for the fix'], answer: 2, explain: 'A flag works within seconds and needs neither a build nor a deployment.' },
]" />

## Key takeaways

- During every deployment **two versions share one database**.
- Schema changes: **expand, migrate, contract**. Each step fits the version before and after.
- Watch out for **locks**: `concurrently`, `not valid`, batches, `lock_timeout`.
- Stop cleanly on `SIGTERM`, and separate **readiness from liveness**.
- **Deploying is not releasing**: flags give you a way back within seconds.
