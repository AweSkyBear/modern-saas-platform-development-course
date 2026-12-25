# The core SaaS data model

> After this lesson you can model users, organizations and memberships so that roles, billing and data ownership
> all have an obvious home.

## Why it matters

A product launches with `users` and `projects.user_id`. Six months later a customer asks to share a project with a
colleague. Then somebody leaves their company and takes the projects along. Then finance wants one invoice for twelve
people. Each request is reasonable, and each needs the same painful migration, because the schema says that a *person*
owns the data.

In a SaaS the **organization** owns the data, and people come and go.

## The five tables at the center

```sql
create table users (
  id    uuid primary key,
  email text not null unique
);
create table organizations (
  id   uuid primary key,
  slug text not null unique,        -- used in URLs: /acme
  name text not null
);
create table memberships (          -- who belongs where, and as what
  org_id  uuid not null references organizations(id),
  user_id uuid not null references users(id),
  role    text not null check (role in ('viewer', 'member', 'admin', 'owner')),
  primary key (org_id, user_id)
);
create table subscriptions (        -- the ORGANIZATION pays
  org_id uuid primary key references organizations(id),
  plan   text not null,
  status text not null
);
create table monitors (             -- your product, and every other product table
  id     uuid primary key,
  org_id uuid not null references organizations(id),
  name   text not null
);
```

Read the middle table twice. The **role is on the membership and not on the user**, because the same person can be an
owner of their side project and a viewer at a client.

What about single users? Give them an organization anyway, created silently at sign-up and called "Ada's workspace". The
UI can hide the concept until they invite someone, and there is only one code path.

::: tip 🌉 Frontend bridge
Put the organization in the **URL** (`/acme/monitors`) rather than in global state. Two tabs can then show two
organizations, links can be shared, and the back button works. Remember the last used one only as a default for `/`.
:::

## Tenant id on every row

`incidents` belong to a monitor, and the monitor belongs to an organization, so strictly speaking `incidents.org_id` is
redundant. Add it anyway:

- Every query can filter by tenant **without a join**.
- Every table can have the same isolation rule (lesson 3).
- You can export, delete or move a customer by walking through the tables.

Redundancy raises the question of whether the two can disagree. A composite foreign key makes that impossible:

```sql
create table monitors  (…, unique (org_id, id));
create table incidents (
  org_id uuid not null, monitor_id uuid not null,
  foreign key (org_id, monitor_id) references monitors (org_id, id)
);
```

Now an Acme incident physically cannot point at a Globex monitor.

## Indexes start with the tenant

Nearly every query asks for "this organization's things, newest first", so the index should look the same:

```sql
create index on monitors (org_id, created_at desc);
```

With this index, the hundredth customer does not slow down the first. Without it, every query scans everybody's rows,
which works beautifully in development and fails after a year of growth. Uniqueness is per tenant as well:
`unique (org_id, name)`, not `unique (name)`.

## Smaller decisions that last

**Ids.** Do not expose counting integers: `/invoices/1042` tells competitors how many invoices you have. Use UUIDs.
Version 7 is time-ordered, which keeps indexes compact. A prefix in the API (`mon_…`, `inc_…`) makes logs and support
tickets readable.

**Time.** Always `timestamptz`, stored in UTC and formatted in the browser. Store a time zone *name* only where it has
meaning, such as "send the report at 9:00 in Sofia".

**Money.** Integers in the smallest unit plus a currency code. Never floats.

**Flexible data.** `jsonb` suits integration settings and custom fields. Anything you filter by, join on or put
constraints around deserves a real column.

**Deleting.** There are three different needs, often confused:

| Need | Approach |
| --- | --- |
| "Oops, undo" | `deleted_at` column, hidden from normal queries, purged after 30 days |
| "What happened?" | Audit log (module 10) |
| "Erase my data" (GDPR) | Real deletion, including files and vendors |

**Derived numbers.** Count rows while counting is cheap. When it is not, keep a counter that is updated in the same
transaction as the row.

## ORM or SQL?

Both. An ORM or query builder with good types (Drizzle, Kysely, Prisma) handles the everyday 90 percent and keeps the
schema and TypeScript in step. For reports, locks and policies you will want SQL, so choose a tool that lets you drop
down to it without a fight. Look at the queries it generates from time to time.

## ▶ Walkthrough

<SequencePlayer
  title="Sign-up creates a tenant, then a second person joins"
  :actors="[
    { id: 'ada', label: 'Ada', icon: '👩' },
    { id: 'api', label: 'API', icon: '🖥️' },
    { id: 'db', label: 'Postgres', icon: '🐘' },
    { id: 'bo', label: 'Bo', icon: '👨' },
  ]"
  :steps="[
    { from: 'ada', to: 'api', label: 'sign up, org name Acme', say: 'Ada signs up and names her organization Acme.' },
    { from: 'api', to: 'db', label: 'insert user, org, membership', say: 'One transaction creates the user, the organization, and a membership with the role owner. There is never an organization without an owner.' },
    { from: 'api', to: 'ada', label: 'redirect /acme', kind: 'res', say: 'She lands on a URL that contains the organization.' },
    { from: 'ada', to: 'api', label: 'create monitor', say: 'She adds a monitor.' },
    { from: 'api', to: 'db', label: 'monitors.org_id = acme', say: 'The monitor belongs to the organization. Ada appears only as created by.' },
    { from: 'bo', to: 'api', label: 'accept invitation', say: 'Ada invites Bo, who already has a Beacon account through another company.' },
    { from: 'api', to: 'db', label: 'insert membership (acme, bo)', say: 'No new user is needed. A second membership row is all it takes, with its own role.' },
    { from: 'ada', to: 'api', label: 'leaves the company', say: 'A year later Ada leaves.' },
    { from: 'api', to: 'db', label: 'delete membership (acme, ada)', say: 'Removing one row ends her access. The monitors stay where they belong, with Acme.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="n2Fluyr3lbc" title="PostgreSQL in 100 Seconds" author="Fireship" />

## ⚖️ Build or buy

Buy the *server*: managed Postgres (Neon, Supabase, RDS, Cloud SQL and others) with automatic backups and
point-in-time recovery. Build the *model*, because it is your business. If your auth vendor offers organizations, you
may use them, but keep your own `organizations` and `memberships` tables in sync, so that foreign keys and queries work
and switching vendors stays possible.

One more thing: a backup that has never been restored is only a hope. Practice the restore once per quarter.

## Common pitfalls

::: warning Role on the user
`users.role = 'admin'` works until one person belongs to two organizations. Then they are an admin in both.
:::

::: warning Email as identity
People change addresses, and companies recycle them. Use the user id everywhere. The email is an attribute and a login
method.
:::

::: warning Unique constraints without the tenant
`unique (name)` on projects means that the second customer who wants a project named "Website" gets an error, and
learns that somebody else has one.
:::

## Quiz

<Quiz :questions="[
  { q: 'Where does the role of a user belong?', options: ['On the user', 'On the organization', 'On the membership that links the two', 'In the JWT only'], answer: 2, explain: 'The same person can have different roles in different organizations.' },
  { q: 'Why store <code>org_id</code> on incidents when the monitor already has it?', options: ['Uniform filtering and isolation without joins, kept consistent by a composite foreign key', 'It saves disk space', 'Postgres requires it', 'To avoid indexes'], answer: 0, explain: 'The small redundancy makes every table follow one rule, and the composite key prevents the values from disagreeing.' },
  { q: 'Which index fits the query for the latest monitors of one organization?', options: ['<code>(created_at)</code>', '<code>(name)</code>', '<code>(created_at, org_id)</code>', '<code>(org_id, created_at desc)</code>'], answer: 3, explain: 'Equality on the tenant comes first, then the sort order. Postgres jumps straight to one slice of the index.' },
  { q: 'A solo user signs up. What should the schema do?', options: ['Attach data to the user until they invite someone', 'Create an organization for them immediately', 'Ask them to pay first', 'Create a separate database'], answer: 1, explain: 'With an organization from the start there is a single code path, and inviting a colleague needs no migration.' },
]" />

## Key takeaways

- The **organization owns** data and pays. Users are connected to it through **memberships**, which carry the role.
- `org_id` on **every** tenant table, protected by composite foreign keys.
- Indexes and unique constraints **start with `org_id`**.
- Choose lasting formats: UUIDs, `timestamptz`, integer money.
- Undo, history and erasure are **three different features**.
