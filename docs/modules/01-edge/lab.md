# Lab: an edge router

**Goal:** run a miniature CDN that serves five surfaces from one process, see its cache at work, and
extend it.

<LabLink lab="01-edge" />

**Time:** about 45 minutes. **Infrastructure:** none.

## What is in the box

| File | What it does |
| --- | --- |
| `src/edge.ts` | `resolveHost()` maps a hostname to a surface and tenant. `createEdge()` is the cache. |
| `src/origin.ts` | Fake origins that count renders and set `Cache-Control` per surface |
| `src/server.ts` | Connects them on port 3000 |
| `test/edge.test.ts` | Seven tests: routing, HIT/STALE, tenant separation, spoofing, purging |

## Step 1 — run it

```bash
cd labs/01-edge
npm install
npm test
npm run dev
```

In a second terminal, act as different visitors by changing the `Host` header:

```bash
curl -si -H "Host: acme.beaconstatus.example" localhost:3000/ | grep -iE "x-cache|age|render"
curl -si -H "Host: status.acme.example"       localhost:3000/ | grep -iE "x-cache|age|render"
curl -si -H "Host: app.beacon.example"        localhost:3000/ | grep -iE "x-cache|render"
```

The first is a `MISS`. The second is a `HIT` with the same render number: the custom domain resolves to
the same tenant, so it shares the entry. The app is always `BYPASS`.

Repeat the first request after 15 seconds. You get `STALE` with the *old* render number, instantly. Repeat
once more and you see the new one. That is stale-while-revalidate.

## Step 2 — purge one tenant

```bash
curl -s -X POST localhost:3000/__purge/tenant:acme
# {"purged":1}
```

## Step 3 — attack it

Try to see another tenant's page by forging the internal header:

```bash
curl -s -H "Host: acme.beaconstatus.example" -H "x-tenant: globex" localhost:3000/new-path
```

You still get Acme. Now delete the line `headers.delete('x-tenant')` in `src/edge.ts` along with the
`set` below it, and watch which test fails.

## Exercises

### 1. Ignore tracking parameters

`/?utm_source=x` and `/` should share a cache entry. Normalize the key.

::: details Solution
```ts
const params = new URLSearchParams(url.search)
for (const name of [...params.keys()]) if (/^utm_|^fbclid$|^gclid$/.test(name)) params.delete(name)
params.sort() // ?a=1&b=2 and ?b=2&a=1 are the same page
const key = `${route.surface}|${route.tenant ?? ''}|${url.pathname}?${params}`
```
:::

### 2. Collapse simultaneous misses

Fire 100 parallel requests at an empty cache. How many renders happen? Make it one.

::: details Solution
Keep a `Map<string, Promise<Entry>>` of requests in flight. On a miss, reuse the pending promise if there
is one. Every waiter must build its **own** `Response` from the stored text, because a response body can
be read only once. Lab 04 implements the same idea as "single-flight".
:::

### 3. Serve stale on error

If the origin throws or returns a 5xx and an expired entry exists, serve the expired one with
`x-cache: STALE-ERROR`.

::: details Hint
Wrap the final `fetchAndStore` call in `try/catch`, and check `res.status >= 500`. The `hit` variable
still holds the expired entry. The real directive for this is `stale-if-error`.
:::

## Stretch goals

- Reserve slugs: `www`, `api` and `admin` must never resolve to a tenant.
- Limit the cache to 1,000 entries and evict the least recently used one. A `Map` remembers insertion order.
- Port `edge.ts` to Cloudflare Workers. Hono runs there unchanged, and only the storage differs.

## What you practiced

Host-based routing, tenant-safe cache keys, stale-while-revalidate, tag purging, and refusing to trust
headers from the client.
