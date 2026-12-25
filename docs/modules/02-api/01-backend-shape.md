# Modular monolith, gateway & request pipeline

> After this lesson you can lay out a SaaS backend that stays easy to change, and explain why every
> request should travel the same path.

## Why it matters

You join a team and ask where the rule "viewers cannot delete monitors" lives. In one handler, someone
says. And in the export job. And in the GraphQL resolver, slightly differently. That is what a backend
without a shape looks like, and every new endpoint makes it worse.

A good shape answers two questions without discussion: **where does this code go?** and **what is
guaranteed before my handler runs?**

## Start with a modular monolith

A **monolith** is one deployable program. A **modular** monolith is one program with clear internal
borders:

```text
src/
  modules/
    identity/      users, sessions, SSO
    orgs/          organizations, members, roles
    billing/       subscriptions, entitlements
    monitors/      the product
    incidents/     the product
    notifications/
  platform/        db, queue, logger, http pipeline
  server.ts        composition root for the web process
  worker.ts        composition root for the background process
```

Three rules make the borders real:

1. **A module exposes functions, not tables.** `incidents` calls `billing.getEntitlements(orgId)`. It never
   selects from `subscriptions`.
2. **Dependencies point one way.** Product modules may use platform modules, never the reverse.
3. **Cross-module side effects travel as events or jobs.** Opening an incident does not call the email
   code, it records that an incident was opened.

A lint rule on import paths enforces the first two for free.

::: tip 🌉 Frontend bridge
This is feature-folder architecture. `features/billing/index.ts` exports a few things and the rest is
private. The reason is the same too: you want to change the inside without touching twenty importers.
:::

What you get compared with separate services is considerable. A function call cannot time out. A
transaction can cover two modules. A refactor is one pull request, and a new colleague runs one command.

## When to split a service out

Split for a **reason you can name**:

| Good reason | Example in Beacon |
| --- | --- |
| Different scaling profile | Uptime checkers in 12 regions, the API in one |
| Different runtime | PDF rendering with a headless browser |
| Different risk | Code that runs customer scripts, in a sandbox |
| Separate team that needs its own release schedule | Rare below about 30 engineers |

"It feels big" is not on the list. Note that the most useful split is not a microservice at all: running
the **same codebase as two processes**, `server` and `worker`. Slow jobs can then never starve requests.

## Do you need an API gateway?

A gateway is one entry point in front of several services. It handles TLS, routing, coarse rate limits and
request ids. With a single backend, your CDN plus your framework's middleware already do that job. Add a
dedicated gateway when there are several backends that should look like one, or when partners need their own
quotas and keys.

One thing never belongs in a gateway: business authorization. "May Ada edit *this* incident?" needs data
that only the service has.

## The request pipeline

Every request passes the same steps in the same order:

```ts
app.use('*',     requestId)       // 1. name it, so logs can be joined
app.use('*',     securityHeaders)
app.use('/v1/*', authenticate)    // 2. who? session cookie or API key → user
app.use('/v1/*', resolveTenant)   // 3. which organization, and is the user a member?
app.use('/v1/*', rateLimit)       // 4. per tenant, now that we know it

app.post('/v1/monitors',
  allow('monitor:write'),         // 5. does the role permit it?
  validate(MonitorInput),         // 6. is the input well formed?
  async (c) => {                  // 7. now, and only now, business logic
    const monitor = await monitors.create(c.var.ctx, c.req.valid('json'))
    return c.json(monitor, 201)
  })

app.onError(toProblemDetails)     // 8. one place turns failures into responses
```

Order matters. Authenticate before validating, so strangers learn nothing about your schema. Resolve the
tenant before rate limiting, so one noisy customer cannot use up another's budget.

The most important idea here is the **request context**: a small object `{ requestId, userId, orgId, role }`
that is built by the pipeline and passed to every function. Handlers never read `orgId` from the body or
the URL without checking it. If business code *requires* a context as its first argument, forgetting the
tenant becomes a type error.

```ts
interface Ctx { requestId: string; userId: string; orgId: string; role: Role }
async function createMonitor(ctx: Ctx, input: MonitorInput): Promise<Monitor>
```

Deny by default as well: a new route without `allow(...)` should fail a test. Ten lines that list all
routes and compare them with an allow-list of public ones will catch the mistake that causes most breaches.

## ▶ Walkthrough

<SequencePlayer
  title="The same path for every request"
  :actors="[
    { id: 'c', label: 'Client', icon: '🌐' },
    { id: 'p', label: 'Pipeline', icon: '🚦' },
    { id: 'h', label: 'Handler', icon: '🧠' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
  ]"
  :steps="[
    { from: 'c', to: 'p', label: 'DELETE /v1/monitors/42', say: 'A request arrives with a session cookie.' },
    { from: 'p', to: 'p', label: 'assign request id', say: 'First it gets an id. Every log line from now on carries it.' },
    { from: 'p', to: 'd', label: 'session, membership', say: 'The pipeline looks up the session and the membership, and builds the request context.' },
    { from: 'p', to: 'c', label: '403 role viewer', kind: 'error', say: 'This user is a viewer. The pipeline refuses, and the handler never runs, so the handler cannot forget the check.' },
    { label: 'a member tries the same', over: ['c', 'd'], kind: 'note', say: 'Now somebody with the right role.' },
    { from: 'c', to: 'p', label: 'DELETE /v1/monitors/42', say: 'Same request, different person.' },
    { from: 'p', to: 'h', label: 'ctx: org, user, role', say: 'All checks pass, and the handler receives a trusted context.' },
    { from: 'h', to: 'd', label: 'delete + audit, one transaction', say: 'It deletes the row and writes the audit entry together, scoped to the tenant.' },
    { from: 'h', to: 'c', label: '204 + x-request-id', kind: 'res', say: 'The answer carries the request id. If the user contacts support, that id leads straight to the logs.' },
  ]"
/>

## Which language and framework?

For a team of frontend developers: **TypeScript on Node**. Shared types and shared people outweigh the
rest. Node handles I/O-heavy work well, and typical SaaS requests are mostly waiting for the database. Its
weak spot is CPU-heavy work, which blocks the event loop for everyone, so move that to a worker.

Python is the natural choice next to machine learning. Go and Java shine for high-throughput services and
large teams. All of them work. Changing language mid-way costs more than any of them would have.

Pick a framework that uses web-standard `Request` and `Response` (Hono, for example) or a mature full one
(Fastify, NestJS). The pipeline matters more than the logo.

## 🎬 Watch

<VideoEmbed id="6ULyxuHKxg8" title="What is API Gateway?" author="ByteByteGo" />

## Common pitfalls

::: warning Distributed monolith
Services that must be deployed together, share a database and call each other in chains have all the costs of
microservices and none of the benefits.
:::

::: warning Logic in the transport layer
When the rules live inside HTTP handlers, jobs and webhooks cannot reuse them, so they get copied. Handlers
should translate HTTP into a function call and back.
:::

## Quiz

<Quiz :questions="[
  { q: 'Which is a good reason to extract a service from a modular monolith?', options: ['The repository has 100,000 lines', 'Uptime checkers have to run in twelve regions while the API runs in one', 'Microservices are the industry standard', 'The team wants to try Go'], answer: 1, explain: 'A different deployment or scaling profile is a concrete reason. Size alone is a matter of internal structure.' },
  { q: 'Where should <code>orgId</code> come from inside a handler?', options: ['The request body', 'A custom header set by the frontend', 'The verified request context built by the pipeline', 'localStorage'], answer: 2, explain: 'Anything the client sends is a claim. The pipeline verifies membership and builds a context the handler can trust.' },
  { q: 'Why rate limit after resolving the tenant?', options: ['Limits can then be per customer, so one of them cannot exhaust the others', 'It is faster', 'Rate limiters need JSON', 'To hide the limits'], answer: 0, explain: 'A coarse per-IP limit at the edge still helps, but fair limits need to know who is calling.' },
  { q: 'What is the most valuable first split of a monolith?', options: ['One service per table', 'A separate login service', 'A GraphQL gateway', 'Running the same code as a web process and a worker process'], answer: 3, explain: 'It isolates slow work from user requests without any new network contracts.' },
]" />

## Key takeaways

- Start with a **modular monolith**: one deployable, modules that expose functions and hide tables.
- Split only for a **named reason**, and split off the worker process first.
- One **pipeline** for all requests: identify, tenant, limit, authorize, validate, execute, record.
- Pass a **context** object explicitly, so forgetting the tenant does not compile.
- **Deny by default**, and test that every route declares its permission.
