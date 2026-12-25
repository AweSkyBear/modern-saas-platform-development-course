# Redis: caching, sessions & rate limits

> After this lesson you can decide what belongs in Redis, cache without serving wrong data, and protect the platform
> with rate limits.

## Why it matters

The dashboard shows "uptime over the last 90 days". The query takes 800 ms, the number changes once a minute, and
two hundred people have the page open. You are calculating the same answer over and over.

On the frontend you would memoize it. On the backend the memo has to be shared by several servers and survive deploys,
and that is the job of Redis: a very fast in-memory store that all your processes can reach over the network.

## Three jobs for one tool

| Job | Data | If it disappears |
| --- | --- | --- |
| **Cache** | Copies of slow answers | Slower for a moment |
| **Sessions** | `session id → user` | Everybody is logged out |
| **Counters and coordination** | Rate limits, locks, pub/sub, queues | Limits reset, messages are lost |

The last column matters most. A cache may lose everything at any time, and your code has to cope. Sessions and queues
may not, so they need persistence switched on and an eviction policy that does not throw them out. Many teams run two
instances for that reason.

## Cache-aside

The standard pattern has three steps: look in the cache; if it is not there, load it from the database; store it with an
expiry.

```ts
async function getUptime(orgId: string) {
  const key = `org:${orgId}:uptime:90d`
  const hit = await redis.get(key)
  if (hit) return JSON.parse(hit)
  const value = await db.computeUptime(orgId)
  await redis.set(key, JSON.stringify(value), 'EX', 60)
  return value
}
```

Three things turn this from a snippet into something you can rely on.

**The key contains the tenant.** `uptime:90d` without an organization shows Acme's numbers to Globex. Row-level security
does not help, because the database was never asked. Build keys only through a helper that *requires* an `orgId`.

**Every key expires.** A time to live (TTL) limits how wrong you can be. If you also invalidate on writes, delete the key
*after* the transaction commits, and keep the TTL for the day when invalidation fails.

**Misses are collapsed.** When a popular key expires, two hundred requests miss at the same moment and all run the slow
query. This is a **cache stampede**. *Single-flight* means that the first request computes while the others wait for its
result. Adding a random few seconds to each TTL prevents many keys from expiring together.

::: tip 🌉 Frontend bridge
You know all three from TanStack Query: the query key with the org id in it, `staleTime`, and request deduplication.
Cache-aside is the same design with a network in between.
:::

## When not to cache

Caching hides problems as easily as it solves them. Before you add it, check:

1. Is there an **index** missing? A fast query needs no cache.
2. Is the endpoint called **too often**? Fix the client.
3. Could the **CDN** or the **browser** do it?
4. Is an old answer acceptable? For permissions and balances it is usually not.

And measure the hit rate. A cache with a 20 percent hit rate mostly adds latency and bugs.

## Sessions

You know JWTs: signed, self-contained, no lookup. For browser sessions in a SaaS, the lookup is a *feature*. With a
session id that points to a server-side record you can log someone out immediately, list active devices, and revoke
everything when a laptop is stolen. The price is one lookup of about a millisecond.

Store the **hash** of the session id, so a leaked dump contains no usable sessions. Postgres works well for this at first.
Redis becomes useful when session lookups dominate your database load. More in
[Authentication](/modules/05-identity/01-authentication).

## Rate limits

Limits protect against attackers, against bugs, and against customers with an enthusiastic `for` loop. Use several
layers:

| Layer | Key | Purpose |
| --- | --- | --- |
| Edge | IP address | Floods and bots |
| Login, password reset | IP + account | Password guessing |
| API | Organization or API key | Fairness between customers |
| Expensive actions | Organization + action | Exports, AI calls, emails |

The **token bucket** is a good default algorithm: a bucket holds up to 100 tokens and refills at 10 per second, and each
request takes one. It permits short bursts, which is how real apps behave, but not a sustained flood. In Redis it has to
run as a single atomic step, such as a Lua script, or two servers will both see the last token.

Tell the client what is going on:

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 12
```

A well-behaved frontend waits that long, adds some jitter, and does not retry blindly.

What if Redis is down? Decide now, not then. API limits usually **fail open**, since serving requests matters more. Limits on
login attempts should fall back to a stricter local limit.

## ▶ Walkthrough

<SequencePlayer
  title="Cache-aside with single-flight"
  :actors="[
    { id: 'u', label: 'Requests', icon: '👥' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 'r', label: 'Redis', icon: '⚡' },
    { id: 'd', label: 'Postgres', icon: '🐘' },
  ]"
  :steps="[
    { from: 'u', to: 'a', label: 'uptime for acme (x200)', say: 'Two hundred people have the dashboard open when the cached value expires.' },
    { from: 'a', to: 'r', label: 'GET org:acme:uptime', say: 'The API looks in Redis. The key contains the tenant.' },
    { from: 'r', to: 'a', label: 'nil', kind: 'res', say: 'It is a miss for all of them.' },
    { from: 'a', to: 'a', label: 'first one loads, others wait', say: 'Single flight: the first request starts loading. The others wait for the same promise instead of starting their own.' },
    { from: 'a', to: 'd', label: 'one 800 ms query', say: 'The database sees one query rather than two hundred.' },
    { from: 'd', to: 'a', label: '99.95 percent', kind: 'res', say: 'The result comes back.' },
    { from: 'a', to: 'r', label: 'SET ... EX 60 + jitter', say: 'It is stored for about a minute, with a few random seconds so that keys do not all expire together.' },
    { from: 'a', to: 'u', label: '200 for everyone', kind: 'res', say: 'All two hundred requests are answered. For the next minute they take a millisecond.' },
    { from: 'a', to: 'r', label: 'DEL after commit', kind: 'event', say: 'When an incident closes, the API deletes the key after the commit, so the next reader sees fresh data.' },
  ]"
/>

## 🎬 Watch

<VideoEmbed id="G1rOthIU-uo" title="Redis in 100 Seconds" author="Fireship" />

<VideoEmbed id="mQCJJqUfn9Y" title="Five Rate Limiting Algorithms ~ Key Concepts in System Design" author="Hello Byte" />

## ⚖️ Build or buy

Buy managed Redis, or a compatible server such as Valkey. Do not add it on day one: a cache in process memory with a short
TTL, and sessions in Postgres, take you a long way. Add Redis when you have **more than one server** and need shared
counters, or when measurements ask for it.

## Common pitfalls

::: warning Cache keys without a tenant
The most common multi-tenant leak after the missing `where` clause.
:::

::: warning Caching null and errors by accident
"Not found" cached for an hour means the thing somebody just created stays invisible for an hour.
:::

::: warning `KEYS *` in production
It scans everything and blocks the server meanwhile. Use `SCAN`, or keep an index of the keys you need.
:::

## Quiz

<Quiz :questions="[
  { q: 'What is a cache stampede?', options: ['Many requests recompute the same expired value at once', 'Redis running out of memory', 'Too many different keys', 'A slow network'], answer: 0, explain: 'Single-flight and TTL jitter are the standard defenses.' },
  { q: 'Row-level security is active, but a cached report shows the data of another customer. Why?', options: ['RLS is broken', 'Redis has a bug', 'The cache key did not contain the organization, and the database was never asked', 'The TTL was too short'], answer: 2, explain: 'A cache sits in front of the database, so every protection inside the database is bypassed on a hit.' },
  { q: 'When should a cache key be deleted after a change?', options: ['Before the transaction starts', 'Inside the transaction', 'Never', 'After the transaction commits'], answer: 3, explain: 'If you delete earlier, another request can reload the old value before the commit and store it again.' },
  { q: 'What is the key benefit of server-side sessions over a stateless JWT?', options: ['They are smaller', 'They can be revoked immediately', 'They need no storage', 'They work without cookies'], answer: 1, explain: 'Deleting the record ends the session at once. A signed token stays valid until it expires.' },
]" />

## Key takeaways

- Redis is for **fast, shared, temporary** data. Know what happens when it vanishes.
- Cache-aside needs **tenant keys, a TTL and single-flight**.
- **Index first, cache second.**
- Rate limit **per tenant** and per sensitive action, and answer with `Retry-After`.
- Do not add Redis before you have a reason you can measure.
