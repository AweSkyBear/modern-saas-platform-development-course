# Choosing a rendering strategy per surface

> After this lesson you can pick static, server or client rendering for each part of a SaaS and defend
> the choice with the audience and the data rather than the framework.

## Why it matters

You know what SSG, SSR and SPA mean. The harder question is which one a given page of a *business*
should use, and what it costs to run. A server-rendered dashboard adds a server to every navigation. A
client-rendered pricing page is slow for exactly the people you are paying to attract.

Two questions settle most cases:

1. **Does everybody see the same thing?** If so, it can be cached, and rendering it once is enough.
2. **Does the visitor arrive cold?** First-time visitors have an empty cache and little patience.
   Daily users have everything cached and care about the tenth click, not the first paint.

## The strategies from an operator's view

| Strategy | HTML is produced | Runs on | If your backend is down |
| --- | --- | --- | --- |
| **Static (SSG)** | At build time | CDN only | Still up |
| **Incremental / cached SSR** | On first request, then cached | CDN + occasional render | Mostly up, slightly stale |
| **SSR per request** | On every request | A server, always | Down |
| **SPA** | In the browser | CDN + API | Shell loads, then shows an error |

The last column is the one framework docs rarely mention. Rendering is an availability decision as much
as a performance one.

## Matching surfaces

| Surface | Same for all? | Cold visitor? | Choice |
| --- | --- | --- | --- |
| Marketing, docs | Yes | Yes | **Static** |
| Blog from a CMS | Yes | Yes | **Static + on-demand revalidation** |
| Customer status page | Per tenant | Yes | **Cached SSR**, purged on change |
| Sign-up and login | Nearly | Yes | **Static shell**, small bundle |
| Dashboard, settings | No | No | **SPA**, or SSR with streaming |
| Shared public report | Per link | Yes | **SSR**, cached when it is not private |

The interesting row is the dashboard. Server rendering gives a faster first view and keeps secrets and
data fetching on the server. A plain SPA is a set of static files: cheap, simple to host, and with one
clear API boundary that a mobile app can use too. Both are right for different teams.

- Choose the **SPA** when the app is a tool people keep open all day, when you want the API to be a
  first-class product, or when the backend is not JavaScript.
- Choose a **full-stack framework** (Next.js, Nuxt, SvelteKit, React Router) when one TypeScript team
  owns both sides and pages are mostly "load data, show it, submit a form".

::: tip 🌉 Frontend bridge
Server Components and loaders are a *backend for frontend* that happens to live in your repository. The
same rules apply as for any API: check the session and the tenant inside every loader and action. A
layout that checks auth does not protect the endpoints underneath it.
:::

## Where the first second goes

A signed-in SPA often opens with a chain of requests: who am I, which organizations do I have, what is
my plan, which flags are on, and finally the data. Each waits for the one before. On a phone with
150 ms of latency that is most of a second of spinner.

Collapse it into one **bootstrap** call:

```ts
// GET /v1/bootstrap
{
  user:  { id: 'usr_1', email: 'ada@acme.example' },
  org:   { id: 'org_1', slug: 'acme', role: 'admin' },
  permissions:  ['monitor:read', 'monitor:write', 'member:invite'],
  entitlements: { monitors: 50, customDomain: true, sso: false },
  flags: { 'new-editor': true },
}
```

Everything here changes rarely and is needed everywhere, so load it once and put it in a provider. The
UI can then render correctly the first time: no upgrade button flashing for paying customers, no menu
items that disappear.

Remember what this data is *for*. It lets the UI **show** the right thing. The server checks permissions
and entitlements again on every request, because anyone can edit a JavaScript object.

## Two things that must not be cached together

The classic accident goes like this. A page is cached for speed, later someone adds a personalized
header, and one user's name is served to everyone. Avoid it by splitting the page:

- a **public part**, cached at the edge and identical for everybody;
- a **private part**, fetched by the browser after load, with `Cache-Control: private, no-store`.

Frameworks offer the same split under names like partial prerendering or islands. The principle is
older than the frameworks: decide per *piece of data* whether it is public.

## ▶ Walkthrough

<SequencePlayer
  title="Opening the app: chained requests, then one bootstrap call"
  :actors="[
    { id: 'b', label: 'Browser', icon: '🌐' },
    { id: 'cdn', label: 'CDN', icon: '⚡' },
    { id: 'api', label: 'API', icon: '🖥️' },
  ]"
  :steps="[
    { from: 'b', to: 'cdn', label: 'GET / and hashed assets', say: 'The shell is static. Script files have a content hash in their name, so returning users already have them.' },
    { from: 'b', to: 'api', label: 'GET /me', say: 'The slow version. First the app asks who is signed in.' },
    { from: 'b', to: 'api', label: 'GET /orgs, then /plan, then /flags', kind: 'error', say: 'Then organizations, then the plan, then the feature flags. Each request waits for the one before, and the user watches a spinner.' },
    { label: 'better: one bootstrap request', over: ['b', 'api'], kind: 'note', say: 'Now the same start with a single bootstrap call.' },
    { from: 'b', to: 'api', label: 'GET /bootstrap', say: 'One round trip asks for everything the whole app needs.' },
    { from: 'api', to: 'api', label: 'user, org, role, plan, flags', say: 'The API gathers it in one place, next to the database, where every lookup takes about a millisecond.' },
    { from: 'api', to: 'b', label: '200 private, no-store', kind: 'res', say: 'The answer is personal, so it is marked private and never stored by the CDN.' },
    { from: 'b', to: 'b', label: 'render the right UI once', say: 'The interface renders correctly the first time. Nothing flashes, and nothing jumps.' },
    { from: 'b', to: 'api', label: 'GET /monitors', say: 'Page data can load in parallel with the bootstrap call, because the organization is already in the URL.' },
  ]"
/>

## Release details that bite

- **Chunk errors after a deploy.** A tab opened yesterday asks for `settings.8f3a.js`, which the new
  release deleted. Keep old assets for a few weeks, and on a failed dynamic import reload once.
- **HTML must not be cached for long.** Hashed assets get `max-age=31536000, immutable`. The HTML that
  points at them gets `no-cache`, which means "store it, but check first".
- **Long-lived tabs run old code.** People keep dashboards open for days. The API must tolerate the
  previous frontend version, and the app should suggest a refresh when a new one is out.

## ⚖️ Build or buy

Static hosting is a commodity: pick any CDN-backed host. Managed platforms for full-stack frameworks
(Vercel, Netlify, Cloudflare) are excellent until cost or the need for long-running processes pushes you
elsewhere. Keep that door open by running background jobs outside the frontend host from the start.

## 🎬 Watch

<VideoEmbed id="W_VV2Fx32_Y" title="Serverless Computing in 100 Seconds" author="Fireship" />

## Common pitfalls

::: warning SSR because it is modern
If a page is behind a login and opened from a bookmark every morning, server rendering improves a
metric nobody feels and adds a server that can fail.
:::

::: warning Trusting the client's copy of permissions
Hiding a button is user experience. Refusing the request is security. You need both, and only one of
them is the frontend's job.
:::

## Quiz

<Quiz :questions="[
  { q: 'Which rendering strategy keeps the pricing page online during a full backend outage?', options: ['SSR per request', 'SPA that loads prices from the API', 'Static HTML on a CDN', 'Streaming SSR'], answer: 2, explain: 'Static files need no backend at request time.' },
  { q: 'What is the main benefit of a bootstrap endpoint?', options: ['It replaces server-side authorization', 'It removes a chain of dependent requests before the first useful render', 'It can be cached publicly', 'It makes the bundle smaller'], answer: 1, explain: 'One round trip returns user, org, permissions, entitlements and flags. The server still enforces every rule.' },
  { q: 'What should the HTML entry file of an SPA use?', options: ['<code>max-age=31536000, immutable</code>', '<code>public, s-maxage=86400</code>', 'No header at all', '<code>no-cache</code>'], answer: 3, explain: 'The HTML points at hashed assets, so it has to be revalidated. The hashed assets themselves can be immutable.' },
  { q: 'Auth is checked in a framework layout. A server action below it has no check. What is the risk?', options: ['The action can be called directly without going through the layout', 'None, the layout covers it', 'Slower rendering', 'A hydration error'], answer: 0, explain: 'Every action and loader is its own endpoint and needs its own session and tenant check.' },
]" />

## Key takeaways

- Ask two questions: **is it the same for everyone**, and **does the visitor arrive cold**?
- Rendering is an **availability** choice: static survives outages, per-request SSR does not.
- Collapse the startup chain into **one bootstrap response**.
- **Split public and private data** before caching anything.
- Keep old assets after a deploy, and expect **old frontends to call new APIs**.
