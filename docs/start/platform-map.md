# The platform map: five layers

> After this lesson you can sketch a modern SaaS platform on a whiteboard, explain what each box is
> for, and say which boxes a new product can leave out.

## Why it matters

Open the network tab of any SaaS you use at work. You will see an app host, an API host, a CDN, an
auth provider, an analytics beacon, a feature-flag request and an error tracker, all before the first
click. From the frontend these look like a pile of unrelated vendors.

They are not. Nearly every SaaS, from a two-person startup to a public company, is built from the same
five layers. Once you know them, a new codebase or a new vendor is just a matter of "ah, that is their
entitlements layer".

What makes a SaaS different from any other web app comes down to three facts:

1. **Many customers share one system.** Their data must never mix.
2. **They pay repeatedly.** Access depends on a subscription that changes over time.
3. **They depend on you.** You run the software, so uptime, security and support are your job.

Most of the platform exists to deal with one of those three.

## The five layers

| Layer | The question it answers | What is in it |
| --- | --- | --- |
| **1. Frontend & edge** | How do users reach us? | Web and mobile app, marketing site, docs, CDN |
| **2. Backend & data** | Where does the logic live? | API, Postgres, tenancy, cache, workers, files |
| **3. Identity & money** | Who are you and what did you pay for? | Login, roles, billing, entitlements, flags |
| **4. Integrations & growth** | How do we connect to the world? | Email, webhooks, public API, analytics, CRM |
| **5. Shipping & running** | How do we change it safely? | CI/CD, cloud, observability, security, compliance |

### 1. Frontend & edge

Not one frontend but several. The **app** sits behind a login and changes daily. The **marketing
site** must be fast and indexable, and is often edited by people who do not write code. The **docs**
are a third thing again. In front of all of them sits a **CDN**, which serves cached files close to
the user, absorbs attacks, and can run small pieces of code. → [Module 01](/modules/01-edge/)

### 2. Backend & data

One **API service** enforces the business rules. **Postgres** is the source of truth. The
**multi-tenancy** layer keeps customers apart. Around the database sit three helpers: **Redis** for
fast, temporary data, **background workers** for slow work, and **object storage** for files.
→ Modules [02](/modules/02-api/), [03](/modules/03-tenancy/) and [04](/modules/04-async/)

### 3. Identity & money

**Authentication** proves who you are. **Authorization** decides what your role allows. **Billing**
tracks what your organization pays for, and **entitlements** translate that into features and limits.
These four answer different questions, and mixing them up is a classic design mistake.
→ Modules [05](/modules/05-identity/) and [06](/modules/06-billing/)

### 4. Integrations & growth

**Transactional email** delivers invitations and invoices. A **public API** and **webhooks** let
customers automate you. **Product analytics** shows how people use the product, and a sync into the
**CRM** tells sales and support about it. → [Module 07](/modules/07-integrations/)

### 5. Shipping & running

**CI/CD** turns a merge into a release. **Cloud infrastructure** runs it. **Observability** tells you
when it breaks. **Security, audit logs and compliance** are what a larger customer's procurement team
will ask about before signing.
→ Modules [08](/modules/08-shipping/), [09](/modules/09-observability/) and [10](/modules/10-compliance/)

## Two planes: product and platform

Another useful cut goes across the layers:

- The **product plane** is what customers pay for. In Beacon: monitors, incidents and status pages.
- The **platform plane** is what every SaaS needs around it: sign-up, organizations, billing, email,
  audit, admin tools.

The platform plane is similar everywhere, which is why so much of it can be bought. Your product plane
is the reason the company exists, so that is where your own engineering time should go.

::: tip 🌉 Frontend bridge
You already make this decision with UI. You would not write a date picker from scratch, but you would
not buy your core editor either. The platform plane is your component library; the product plane is
the screen customers open every day.
:::

## ▶ Walkthrough

One click, all five layers. A teammate at Acme adds a monitor in Beacon:

<SequencePlayer
  title="One click through the whole platform"
  :actors="[
    { id: 'app', label: 'Web app', icon: '🌐' },
    { id: 'edge', label: 'CDN / edge', icon: '⚡' },
    { id: 'api', label: 'API', icon: '🖥️' },
    { id: 'db', label: 'Postgres', icon: '🐘' },
    { id: 'out', label: 'Workers', icon: '⚙️' },
  ]"
  :steps="[
    { from: 'app', to: 'edge', label: 'POST /v1/monitors', say: 'The user clicks Add monitor. The request first reaches the edge network, a few milliseconds away. This is layer one.' },
    { from: 'edge', to: 'api', label: 'filtered, TLS terminated', say: 'The edge drops obvious attacks and forwards the request to the API, layer two.' },
    { from: 'api', to: 'api', label: 'session, org, role', say: 'Layer three. The API finds the session, works out which organization this is, and checks that the role allows creating monitors.' },
    { from: 'api', to: 'api', label: 'entitlement: 12 of 50 used', say: 'Still layer three. The Team plan includes fifty monitors, so this one is allowed.' },
    { from: 'api', to: 'db', label: 'insert monitor + audit + job', say: 'The API writes the monitor, an audit entry and a background job in a single transaction, with row level security limiting it to this tenant.' },
    { from: 'db', to: 'api', label: 'committed', kind: 'res', say: 'All three are saved, or none of them would be.' },
    { from: 'api', to: 'app', label: '201 Created', kind: 'res', say: 'The user gets an answer quickly, because the slow work has not happened yet.' },
    { from: 'db', to: 'out', label: 'job claimed', kind: 'event', say: 'A worker picks up the job and runs the first check.' },
    { from: 'out', to: 'out', label: 'webhook, email, analytics', kind: 'event', say: 'Layer four. The worker delivers the customer webhook and records a product event.' },
    { label: 'one trace links every step', over: ['app', 'out'], kind: 'note', say: 'Layer five watches it all. One trace id connects every step, so when something fails you can see exactly where.' },
  ]"
/>

## You do not need all of it

The full map is where you may end up, not where you begin. A sensible first version is one codebase,
one Postgres database and four or five vendors:

| Need | Day one | Add later, when… |
| --- | --- | --- |
| App + API | One full-stack deployment | the API gets other consumers, or needs its own scaling |
| Data | One managed Postgres, `org_id` on every row | a customer contract demands separation |
| Cache | None | a measured query is hot |
| Jobs | A table in Postgres | throughput or features outgrow it |
| Login | A hosted provider or a solid library | an enterprise deal asks for SSO |
| Billing | Stripe Checkout and its customer portal | usage-based pricing arrives |
| Observability | Error tracking and an uptime check | you have an on-call rotation |

Three things are expensive to add afterwards, so do them from the start: **a tenant id on every row**,
**organizations rather than just users**, and **an entitlement check rather than `if (plan === 'pro')`**.

::: warning Resume-driven architecture
Microservices, Kubernetes, Kafka and multi-region solve problems of scale and team size. Before you
have those problems they only slow you down. Every box on the map has to be deployed, monitored, paid
for and understood by whoever is on call.
:::

## ⚖️ Build or buy

A rule of thumb that survives most arguments:

- **Buy** what is dangerous to get wrong and the same for everybody: card payments, email delivery,
  password and SSO handling, the database server itself.
- **Build** what expresses your product or your data model: tenancy, permissions, entitlements, and
  the product plane.
- **Wrap** what you buy. Keep each vendor behind one small module of your own, so that your code says
  `sendInvite()` rather than calling an email SDK in thirty places.

## Common pitfalls

::: warning Treating "user" as the customer
In B2B the customer is an **organization**. Users join, leave and belong to several. If billing or data
hangs off the user, you will be migrating it later under pressure.
:::

::: warning Counting only the vendor's price
A self-hosted tool is free until it needs upgrading at 2 a.m. Compare the subscription with the hours,
including the unpleasant ones.
:::

## Quiz

<Quiz :questions="[
  { q: 'Which question do <strong>entitlements</strong> answer?', options: ['Who is this user?', 'What does this role allow?', 'Which features and limits has this organization paid for?', 'Is the service healthy?'], answer: 2, explain: 'Authentication is about identity, authorization about roles, and entitlements about what the subscription includes.' },
  { q: 'Which of these is hardest to retrofit into a running SaaS?', options: ['A tenant id on every row', 'A Redis cache', 'A docs site', 'An error tracker'], answer: 0, explain: 'Tenancy touches every table, query, index and job. The other three can be added next to a running system.' },
  { q: 'A new team of three is starting a B2B product. What is a sensible backend?', options: ['Ten microservices on Kubernetes', 'One database per customer', 'Kafka plus a data lake', 'One deployable app and one managed Postgres'], answer: 3, explain: 'Start with the fewest moving parts that keep tenant isolation intact, and add boxes when a measured need appears.' },
  { q: 'What is the best candidate to buy rather than build?', options: ['The rules for who may edit an incident', 'Card payment processing', 'How a monitor detects an outage', 'The structure of your tenant data'], answer: 1, explain: 'Payments are high risk and identical for every company. The others express your own product.' },
]" />

## Key takeaways

- A SaaS platform has **five layers**: frontend and edge, backend and data, identity and money,
  integrations and growth, shipping and running.
- What sets SaaS apart: **shared by many customers, paid for repeatedly, operated by you**.
- The **platform plane** is similar everywhere, so buy much of it. Build the **product plane**.
- Start with **one app, one Postgres and a few vendors**. Add boxes when something hurts.
- Get three things right on day one: **tenant ids, organizations, entitlement checks**.
