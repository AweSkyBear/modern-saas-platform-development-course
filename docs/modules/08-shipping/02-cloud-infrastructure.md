# Cloud infrastructure & containers

> After this lesson you can choose hosting for each part of the platform, and explain what a container, a region and "infrastructure as code" do for you.

## Why it matters

The app runs on a frontend platform. The new worker has to run *continuously*, which that platform does not offer. Someone suggests Kubernetes. Someone else says "just rent a server for €5". Both are right for somebody, and wrong for most.

The question is not which technology is best, but **how much of the operation you want to do yourself**.

## The ladder

| Step | Examples | You take care of | Suits |
| --- | --- | --- | --- |
| **Managed platform (PaaS)** | Render, Railway, Fly.io, Heroku | Code, configuration | Most SaaS up to considerable size |
| **Serverless functions** | Vercel, Cloudflare Workers, Lambda | Code, and their limits | Uneven traffic, webhooks, edge logic |
| **Managed containers** | Cloud Run, AWS ECS/Fargate, Azure Container Apps | Images, network, scaling rules | Teams with cloud requirements |
| **Kubernetes** | EKS, GKE, AKS | All that, plus the cluster | Many services, a platform team |
| **Virtual machines** | EC2, Hetzner | Everything, including security updates | Special needs, tight budgets |

Start as high as you can. Each step down gives you control and takes away time. With a container image, moving down later is manageable, and that is a good reason to use containers from the start.

## Containers in one minute

A **container image** packs your program with everything it needs: the Node version, system libraries, dependencies. The **container** is a running copy, isolated from others on the same machine. The result is that it runs the same on your laptop, in CI and in production.

```dockerfile
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-alpine
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
USER node
CMD ["node", "src/server.ts"]
```

Four habits: dependencies in their own layer (faster builds), a small base image, **not running as root**, and no secrets in the image, because anyone who has the image can read them.

::: tip 🌉 Frontend bridge
A lockfile pins your npm packages. An image pins everything *below* npm as well. "Works on my machine" becomes "then we ship your machine".
:::

## Serverless and its fine print

Functions scale to zero and to thousands without any work from you. What to know beforehand:

- **Cold starts**: the first request after a pause takes longer.
- **Database connections**: a thousand function instances open a thousand connections, and Postgres copes with a few hundred. You need a **pooler** in between (PgBouncer, or one included with your provider).
- **Time limits**: long exports and permanent connections do not fit well.
- **After the response** the process may be frozen. Background work belongs in a queue.
- **Cost**: unbeatable with little traffic, often more expensive with constant high load.

## A typical setup

```text
          CDN / WAF
        ┌────┴─────┐
   static app    load balancer
                    │
               API ×2..n  ─── worker ×1..n
                    │              │
        ┌───────────┼──────────────┤
     Postgres     Redis      object storage
   (+ standby)
```

Points that matter for each box:

- **API**: at least two instances, so that one can fail or be replaced. No local state: sessions, files and counters live elsewhere.
- **Worker**: the same image with a different start command, scaled by the length of the queue.
- **Postgres**: managed, with a standby in another availability zone and point-in-time recovery. Not reachable from the internet.
- **Network**: only the load balancer is public. Everything else is private.

## Environments

| Environment | Purpose | Data |
| --- | --- | --- |
| Local | Development | Generated |
| Preview | One per pull request | Generated |
| Staging | Last check, same structure as production | Generated or anonymized |
| Production | Customers | Real |

Use **separate accounts** or projects for production. Then a mistake in staging cannot reach production, simply because the credentials do not work there.

## Infrastructure as code

Clicking in a cloud console is fast and leaves no trace. Half a year later nobody knows why that port is open. **Infrastructure as code (IaC)** describes the setup in files: Terraform/OpenTofu, or Pulumi and SST if you prefer TypeScript.

Changes then go through a pull request. The tool shows a **plan** of what it would create, change or delete. Read it with care, above all the word *destroy*. For a small platform setup, the configuration file of your PaaS (`render.yaml`, `fly.toml`) already does the job.

## Regions, backups, costs

**One region is enough** for a long time. Pick the one near your customers, or the one their contracts require, and let the CDN take care of the rest. Several active regions multiply complexity, because data must be kept in sync.

**Backups** are only as good as the last restore you tried. Define two numbers: how much data you may lose at most (**RPO**) and how long recovery may take (**RTO**). Then measure them in an exercise. Keep a copy in another account, so that a compromised one cannot delete everything.

**Costs** surprise with outbound traffic, idle test environments, logs and oversized databases. Set a budget alarm on the first day, and label resources by environment.

## ▶ Walkthrough

<SequencePlayer
  title="A machine dies, and nobody notices"
  :actors="[
    { id: 'u', label: 'Users', icon: '👥' },
    { id: 'lb', label: 'Balancer', icon: '⚖️' },
    { id: 'a', label: 'API 1', icon: '🖥️' },
    { id: 'b', label: 'API 2', icon: '🖥️' },
    { id: 'o', label: 'Platform', icon: '🎛️' },
  ]"
  :steps="[
    { from: 'u', to: 'lb', label: 'requests', say: 'All traffic enters through the load balancer. Nothing else is public.' },
    { from: 'lb', to: 'a', label: 'half of them', say: 'Half of the requests go to the first instance.' },
    { from: 'lb', to: 'b', label: 'the other half', say: 'The rest go to the second. Neither keeps local state, so it does not matter who answers.' },
    { from: 'lb', to: 'a', label: 'GET /healthz: no answer', kind: 'error', say: 'The machine under instance one fails. The regular health check gets no answer.' },
    { from: 'lb', to: 'b', label: 'all traffic', say: 'After a few seconds the balancer sends everything to instance two.' },
    { from: 'o', to: 'o', label: 'wanted 2, running 1', say: 'The platform compares the desired state with reality, and one instance is missing.' },
    { from: 'o', to: 'a', label: 'start image app:3f9c2a1', say: 'It starts the same image on a healthy machine.' },
    { from: 'a', to: 'lb', label: 'healthy again', kind: 'res', say: 'As soon as the health check succeeds, the new instance receives traffic.' },
    { from: 'u', to: 'u', label: 'noticed nothing', say: 'Sessions are in the database and files are in the bucket. Nobody was logged out, and nobody was woken up.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="Gjnup-PuquQ" title="Docker in 100 Seconds" author="Fireship" />

<VideoEmbed id="PziYflu8cB8" title="Kubernetes Explained in 100 Seconds" author="Fireship" />

## ⚖️ Build or buy

Recommendation for a team of up to about ten people: **PaaS for API and worker, managed Postgres, static hosting with CDN, bucket from any provider.** Change when you can name the reason: a contract demands a specific cloud, costs exceed the salary of someone who would operate it, or you
need networking the platform does not provide.

## Common pitfalls

::: warning Kubernetes for three services
A cluster needs upgrades, monitoring, ingress, certificates and someone who understands it at night. Without a platform team you pay for this with product development.
:::

::: warning State on the server
Uploads in `./uploads`, sessions in memory, an in-process cron. Each works with one instance and breaks with the second.
:::

::: warning Database open to the world
Bots find a public Postgres port within minutes. Use a private network, and a tunnel for people.
:::

## Quiz

<Quiz :questions="[
  { q: 'What does a container image add to a lockfile?', options: ['Encryption', 'Faster JavaScript', 'It also pins the runtime and system libraries', 'Automatic scaling'], answer: 2, explain: 'The complete environment under your code is identical everywhere.' },
  { q: 'Why do serverless functions often need a connection pooler?', options: ['Many instances would each open connections, more than Postgres can handle', 'Functions cannot use TCP', 'Poolers encrypt the traffic', 'To avoid cold starts'], answer: 0, explain: 'Each Postgres connection costs memory. The pooler shares a few real ones among many clients.' },
  { q: 'What is the best protection against a staging mistake reaching production?', options: ['A warning in the wiki', 'Different colors in the terminal', 'The same credentials with great care', 'Separate accounts with separate credentials'], answer: 3, explain: 'If the credentials do not work there, the mistake is impossible, not just unlikely.' },
  { q: 'What do RPO and RTO describe?', options: ['Request and response size', 'Maximum data loss and maximum recovery time', 'Region and replica count', 'Price per hour'], answer: 1, explain: 'They turn having backups into a promise you can test.' },
]" />

## Key takeaways

- Choose hosting by **how much operation you want to own**, and start high on the ladder.
- **Containers** keep your options open. No root, no secrets in the image.
- **At least two stateless instances**, a private database, one public entrance.
- Describe infrastructure **in files**, and read the plan before applying it.
- **Practice the restore**, and set a budget alarm on day one.
