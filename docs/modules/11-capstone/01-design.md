# Choosing a lean architecture

> After this lesson you can answer "how should we build this?" with a small, reasoned design, for your product and your team instead of someone else's.

## Why it matters

A modern platform has five layers and more than twenty building blocks. If you set up all of them before launch, you will have an impressive diagram and no customers. If you ignore them, you will rebuild the foundations when the first big customer arrives.

The skill lies in between: **decide what is hard to change, and postpone the rest.**

## Three questions first

**Who is the customer?**

| | B2B | B2C |
| --- | --- | --- |
| Tenant | An organization with members and roles | Usually one person or family |
| Typical load | Few customers, much data each | Many users, little data each |
| Sign-in | Google/Microsoft, later SSO and SCIM | Passkeys, social login |
| Payment | Invoices, seats, contracts, yearly | Card and app stores, monthly |
| Must-haves | Roles, audit log, security questionnaire | Fast onboarding, abuse protection, mobile |
| First scaling issue | One very large tenant | Peaks in traffic |

**Which stack does the team know?** The best technology is the one you can repair at night. TypeScript in front and back is a real advantage for a team of frontend developers. If your backend colleagues know Python, Go, C# or Java, take that. No concept in this course depends on Node.

**How many people will run it?** Each component needs updates, monitoring and someone who understands it. With three people, five components are a lot.

## Hard and easy to change

Spend your design time on the left column:

| Hard to change later | Easy to change later |
| --- | --- |
| `org_id` on every row, RLS | Hosting provider (with containers) |
| Users and memberships as separate tables | Email provider |
| Audit log from the beginning | Job queue: Postgres table → Redis → service |
| Public URLs and public API | Cache in front of a slow query |
| One module structure with clear boundaries | Extracting a module as a service |
| Payment events processed idempotently | Prices and plan contents |

## The lean default

For a B2B SaaS with one to five developers this is a well-founded start:

| Need | Choice | Postponed |
| --- | --- | --- |
| Marketing and docs | Static site, CDN | CMS |
| App | React or Vue SPA, or a full-stack framework | Micro-frontends, mobile apps |
| API and worker | **One codebase, two processes**, in a container on a PaaS | Microservices, Kubernetes |
| Data | **One managed Postgres** with `org_id` and RLS | Database per tenant, sharding |
| Jobs | Table in Postgres | Redis, message broker |
| Cache | None | Redis, when a measurement calls for it |
| Files | Bucket with presigned URLs | |
| Identity | Auth vendor or a mature library | SSO until asked for |
| Billing | Hosted checkout, customer portal, webhooks | Usage-based pricing |
| Entitlements | Typed object + overrides | Service |
| Email | Provider + `notify()` | Preference center |
| Analytics | One tool, 15 events | Warehouse |
| Delivery | GitHub Actions, previews, expand/contract | Canary |
| Visibility | Error tracking, JSON logs, uptime check | Full tracing |
| Security | Baseline, audit log | SOC 2 |

You operate three things: API, worker, database. Everything else is a vendor or a file.

::: tip 🌉 Frontend bridge
It is like starting with a component library, a router and server state, without a design-system team and module federation. Nobody would call that unprofessional. It fits the size.
:::

## Variations

**One or two people, B2C.** A full-stack framework such as Next.js or SvelteKit, a platform with auth, database and storage in one (Supabase, Firebase), and a merchant of record. Speed is all that counts. Keep the plan logic on the server regardless.

**Five to fifteen people, B2B.** The default, plus Redis, tracing, feature flags for organizations, a staging environment, on-call. Modules get owners.

**Fifteen or more.** One or two services are extracted where load or teams differ: in Beacon, the checks. Infrastructure as code, a platform team, warehouse, SOC 2.

**Regulated customers from day one.** Region per organization, SSO, a longer audit history, perhaps a separate database for individual customers. Even then: one codebase.

## Writing down decisions

An **architecture decision record (ADR)** is one page in the repository:

```md
# 007 — Jobs in a Postgres table
Context: We send ~2,000 emails and run ~50,000 checks a day. Three developers.
Decision: Jobs table with SKIP LOCKED. No Redis.
Consequences: Job and data change share one transaction. We pay with load on the database.
Revisit when: > 500 jobs per second, or job queries appear among the top 5 in pg_stat_statements.
```

The last line is the most valuable one. It turns "we should have…" into an agreed signal. It also ends a debate that would otherwise come back every month.

## Beacon's design

Applying this to our example: B2B, three developers, TypeScript. Peculiarities:

- **The status page is read when everything is on fire.** So it is a separate surface with its own domain and edge caching, and does not need a session.
- **Checks are the core promise.** They run in a worker, independently of the API. If the app is down, checks continue.
- **Checks fetch customers' URLs**, so SSRF protection is part of the core rather than an afterthought.
- **Check results grow quickly.** The table is partitioned by month as soon as there are millions of rows.

## ▶ Walkthrough

<SequencePlayer
  title="A design meeting in nine questions"
  :actors="[
    { id: 'f', label: 'Founder', icon: '🧑‍💼' },
    { id: 'd', label: 'Developer', icon: '🧑‍💻' },
    { id: 'a', label: 'Design', icon: '📐' },
  ]"
  :steps="[
    { from: 'f', to: 'd', label: 'we need microservices', say: 'A founder has read a lot of conference talks and wants an architecture that scales from the first day.' },
    { from: 'd', to: 'f', label: 'who is the customer?', kind: 'res', say: 'The developer answers with questions. Who will buy this? Small software companies, so business customers.' },
    { from: 'd', to: 'a', label: 'org_id everywhere, RLS, audit log', say: 'That decides the parts that are hard to change. Organizations, isolation and an audit log are built in from the start.' },
    { from: 'f', to: 'd', label: 'and millions of checks?', say: 'What about the load? They do the arithmetic. A thousand customers with fifty monitors make about eight hundred checks per second.' },
    { from: 'd', to: 'a', label: 'worker as its own process', say: 'So checks run in a separate process that can be scaled on its own. It is still the same codebase.' },
    { from: 'f', to: 'd', label: 'Kafka, then?', say: 'Is a message broker needed? With three developers the answer is a table in Postgres.' },
    { from: 'd', to: 'a', label: 'ADR: revisit at 500 jobs/s', kind: 'note', say: 'They write down the decision, together with the number at which they will look at it again.' },
    { from: 'f', to: 'd', label: 'what about SSO?', say: 'And single sign-on? It will come when the first customer asks. The data model is ready for it.' },
    { from: 'd', to: 'f', label: 'API, worker, Postgres. Friday.', kind: 'res', say: 'Three things to operate, and a first version by Friday. Nothing in it has to be thrown away later.' },
  ]"
/>

## Common pitfalls

::: warning Resume-driven development
"I'd like to try Kafka" is a fine reason for a weekend project. In the product, a new component needs a problem that existing ones do not solve.
:::

::: warning Postponing the wrong things
"We'll add tenancy later" is the most expensive sentence in SaaS. `org_id` costs an hour today and a quarter in two years.
:::

## Quiz

<Quiz :questions="[
  { q: 'Which decision deserves the most care at the beginning?', options: ['Which email provider to use', 'How tenants are modeled in the database', 'Which log platform to use', 'Which PaaS to choose'], answer: 1, explain: 'The data model reaches every query and every row. Providers can be replaced behind an interface.' },
  { q: 'Three developers plan their first version. Which background job solution fits?', options: ['Kafka', 'A Kubernetes operator', 'A jobs table in the existing Postgres', 'None, do it in the request'], answer: 2, explain: 'No new component, transactional with the data, and enough for a long time.' },
  { q: 'What is the most useful part of an ADR in the long run?', options: ['The condition for revisiting the decision', 'The date', 'The list of participants', 'The logo'], answer: 0, explain: 'It replaces recurring debates with an agreed, measurable signal.' },
  { q: 'What is a typical difference between B2B and B2C?', options: ['B2C needs no security', 'B2B needs no billing', 'B2C always needs microservices', 'In B2B the tenant is an organization with members, roles and an audit log'], answer: 3, explain: 'This shapes the data model, sign-in, permissions and sales.' },
]" />

## Key takeaways

- Ask **who buys, what the team knows, and who will run it**. Only then choose technology.
- Invest in what is **hard to change**: tenancy, identity, audit, idempotency, public interfaces.
- Lean default: **API, worker, Postgres**, and vendors for the rest.
- Do the **arithmetic** before you scale.
- Write down decisions **with a signal for revisiting them**.
