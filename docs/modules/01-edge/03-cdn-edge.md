# CDN, edge logic & tenant domains

> After this lesson you can configure caching for each surface, purge precisely, and route customer
> domains to the right tenant without leaking anything between them.

## Why it matters

Acme's website goes down. Within a minute fifty thousand people open Acme's Beacon status page. If each
visit runs a database query, Beacon goes down next, at the exact moment its customer needs it most.

A CDN turns those fifty thousand requests into a handful. It is the cheapest scaling you will ever buy,
and also the easiest place to show one customer's data to another. Both facts follow from the same
mechanism, so it pays to understand it.

## What the edge does for you

A CDN is a network of servers in hundreds of cities that receives traffic before you do:

- **Caching**: answers without asking your origin.
- **TLS and HTTP/3**: ends connections close to the user, so handshakes are fast.
- **Protection**: absorbs DDoS traffic, and filters bots and known attacks (a WAF).
- **Edge functions**: runs small pieces of your code before or instead of the origin.

## Cache-Control, the parts that matter

```http
Cache-Control: public, max-age=0, s-maxage=10, stale-while-revalidate=60
```

| Directive | Speaks to | Meaning |
| --- | --- | --- |
| `max-age` | Browsers | How long the visitor's own copy is fresh |
| `s-maxage` | Shared caches (CDN) | Overrides `max-age` at the edge |
| `stale-while-revalidate` | Whoever holds the copy | Serve the old copy now, refresh behind it |
| `private` | Shared caches | Do not store: this is personal |
| `no-store` | Everyone | Do not keep it anywhere |

The pattern above is worth memorizing. Browsers always check back, the CDN answers for ten seconds, and
for the next minute nobody waits for a refresh. Why keep browsers at zero? Because **you can purge a CDN,
but you cannot purge a laptop**.

| Surface | Header |
| --- | --- |
| Hashed assets | `public, max-age=31536000, immutable` |
| Marketing, docs | `public, max-age=0, s-maxage=3600, stale-while-revalidate=86400` |
| Status page | `public, max-age=0, s-maxage=10, stale-while-revalidate=60` |
| App HTML | `no-cache` |
| API | `private, no-store` |

::: tip 🌉 Frontend bridge
`stale-while-revalidate` is the behavior SWR and TanStack Query are built around. The CDN does the same
thing one level up, for all users at once.
:::

## The cache key

A cache is a `Map`. The **key** decides which requests share an answer, and by default it is host plus
path plus query string. Two rules keep you safe:

1. **Everything the response depends on is in the key.** If the page differs by tenant, the tenant has
   to be in it. Usually the hostname takes care of that.
2. **Nothing else is.** If `?utm_source=` is part of the key, every campaign link misses the cache.

Then there is the rule above all rules: **never store a response that sets a cookie or depends on one**.

## Purging by tag

Short lifetimes are a fine default. When a change must be visible at once, purge. Purging by URL is
fragile, because the same data appears on many pages. Label responses instead:

```http
Cache-Tag: tenant:acme, page:status
```

When an incident opens, the backend calls the CDN's API to purge `tenant:acme`. Every page for Acme
refreshes and nobody else's does. Vendors call these cache tags or surrogate keys.

## Tenant routing

Customers want `acme.beaconstatus.example`, and larger ones want `status.acme.example`.

**Subdomains** need a wildcard DNS record and a wildcard certificate, once. The edge or the API reads
the `Host` header and looks up the slug. Reserve names such as `www`, `api`, `admin` and `support`
before a customer registers them.

**Custom domains** need more steps for each customer:

1. The customer enters a domain, and you show them DNS records to create: a `CNAME` pointing at you and
   a `TXT` record that proves ownership.
2. You poll DNS until both are there.
3. You request a TLS certificate. CDN vendors and platforms sell this as an API.
4. You store `domain → tenant`, and the router uses it.

Two security notes. Verify ownership *before* routing, or someone will claim a domain that is not theirs.
And when a customer leaves, tell them to delete the `CNAME`: a record that still points at you can be
claimed by your next customer, which is called a **subdomain takeover**. A `TXT` token that is unique to
each tenant prevents it.

## What belongs in edge code

Edge functions start fast and run everywhere, but they have tight CPU and memory limits, and they are far
from your database.

| Good at the edge | Better at the origin |
| --- | --- |
| Redirects, host → tenant routing | Anything with several queries |
| A/B test and flag assignment by cookie | Business rules |
| Rejecting requests that have no session | Deciding what a session may do |
| Coarse rate limits, geo rules | Writes |

A function in Sydney that makes five queries to a database in Frankfurt is slower than a server in
Frankfurt. Move compute next to the **data**, and cached answers next to the **user**.

The edge check is a convenience and not a security boundary: the API verifies the session again. And
since the origin trusts headers like `x-tenant` that the edge adds, the edge must **strip the incoming
version first**, and the origin must accept traffic only from the edge.

## ▶ Walkthrough

<SequencePlayer
  title="A traffic spike on a customer status page"
  :actors="[
    { id: 'u', label: 'Visitors', icon: '👥' },
    { id: 'e', label: 'Edge', icon: '⚡' },
    { id: 'o', label: 'Origin', icon: '🖥️' },
    { id: 'w', label: 'Worker', icon: '⚙️' },
  ]"
  :steps="[
    { from: 'u', to: 'e', label: 'GET status.acme.example', say: 'The first visitor opens the Acme status page through the custom domain Acme connected.' },
    { from: 'e', to: 'e', label: 'host is tenant acme', say: 'The edge looks up the hostname, finds the tenant, and drops any tenant header the client tried to send.' },
    { from: 'e', to: 'o', label: 'cache MISS: render', say: 'Nothing is cached yet, so one request goes to the origin.' },
    { from: 'o', to: 'e', label: 's-maxage=10, tag tenant:acme', kind: 'res', say: 'The origin renders the page and labels it with the tenant.' },
    { from: 'u', to: 'e', label: '50,000 more requests', say: 'Acme has an outage, and everybody opens the page at once.' },
    { from: 'e', to: 'u', label: 'HIT', kind: 'res', say: 'All of them are answered from the cache. The origin does not notice.' },
    { from: 'w', to: 'e', label: 'purge tenant:acme', kind: 'event', say: 'A worker detects the outage, opens an incident, and purges only the pages that belong to Acme.' },
    { from: 'e', to: 'o', label: 'one request per location', say: 'The next visitor in each location triggers one fresh render, while other visitors wait for that same result.' },
    { from: 'e', to: 'u', label: 'incident visible', kind: 'res', say: 'Within a second everyone sees the incident, and the database handled only a handful of queries.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="RI9np1LWzqw" title="What Is A CDN? How Does It Work?" author="ByteByteGo" />

## ⚖️ Build or buy

Buy, always. Nobody builds a CDN. Your decisions are the headers, the key and the purge strategy, and
those carry over between vendors. Put the CDN in front of *everything*, including the API, because even
uncached traffic benefits from protection and faster handshakes.

## Common pitfalls

::: warning Caching errors
A brief outage cached for an hour is an hour-long outage. Store only successful responses, or give errors
a lifetime of a few seconds.
:::

::: warning An origin anyone can reach
If attackers find the origin's address they go around the edge, its WAF and its rate limits, and can
forge the headers you trust. Restrict the origin with a tunnel, mutual TLS or an allow-list.
:::

::: warning Vary on everything
`Vary: Cookie` or `Vary: User-Agent` creates practically one entry per visitor, which is the same as
no cache.
:::

## Quiz

<Quiz :questions="[
  { q: 'Why use <code>max-age=0, s-maxage=10</code> for a status page?', options: ['Browsers check back while the CDN absorbs the load, and you can purge the CDN', 'Browsers cache it for ten seconds and the CDN never does', 'It disables caching', 'It encrypts the page'], answer: 0, explain: 'You control the CDN copy and can purge it. You have no way to purge a copy on a visitor laptop.' },
  { q: 'What is the most reliable way to refresh all pages of one customer?', options: ['Purge the whole cache', 'Wait for expiry', 'Purge by a tag such as <code>tenant:acme</code>', 'Change the URL of every page'], answer: 2, explain: 'Tags describe what a response contains, so you purge exactly the affected pages and nothing else.' },
  { q: 'An edge function in Sydney runs six queries against a database in Frankfurt. What should you do?', options: ['Add more edge locations', 'Run that logic next to the database, and cache its result at the edge', 'Use a bigger edge function', 'Move the user'], answer: 1, explain: 'Each query crosses the planet. Keep chatty compute near the data and cached answers near the user.' },
  { q: 'Why must the edge remove an incoming <code>x-tenant</code> header?', options: ['It wastes bandwidth', 'Headers are case sensitive', 'Browsers forbid it', 'The origin trusts it, so a client could choose any tenant'], answer: 3, explain: 'Any header the origin trusts has to be set by you alone. Strip first, then set.' },
]" />

## Key takeaways

- Learn one header by heart: `public, max-age=0, s-maxage=…, stale-while-revalidate=…`.
- The **cache key** must contain everything the response depends on, the tenant above all.
- **Purge by tag**, not by URL.
- **Verify custom domains** before routing them, and guard against takeovers when customers leave.
- Keep edge code small: route, redirect, reject. Business logic stays **next to the database**.
