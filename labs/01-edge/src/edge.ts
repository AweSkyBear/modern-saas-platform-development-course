// A tiny "edge": everything a CDN worker does in front of a SaaS, as one Hono app.
// It decides which surface a hostname belongs to, resolves tenants, and caches public pages.
import { Hono } from 'hono'

export type Surface = 'marketing' | 'docs' | 'app' | 'api' | 'status'
export type Route = { surface: Surface; tenant?: string }
export type Origin = (route: Route, req: Request) => Promise<Response>

export interface EdgeOptions {
  origin: Origin
  /** Custom domains customers connected, e.g. status.acme.example -> acme */
  customDomains: Map<string, string>
  now?: () => number
}

const FIXED: Record<string, Surface> = {
  'beacon.example': 'marketing',
  'docs.beacon.example': 'docs',
  'app.beacon.example': 'app',
  'api.beacon.example': 'api',
}
// Customer content lives on a separate registrable domain, so a script on a customer page
// can never read or set cookies for *.beacon.example.
const TENANT_SUFFIX = '.beaconstatus.example'

export function resolveHost(host: string, customDomains: Map<string, string>): Route | undefined {
  const h = host.toLowerCase().replace(/:\d+$/, '')
  if (FIXED[h]) return { surface: FIXED[h] }
  if (h.endsWith(TENANT_SUFFIX)) {
    const tenant = h.slice(0, -TENANT_SUFFIX.length)
    return /^[a-z0-9-]+$/.test(tenant) ? { surface: 'status', tenant } : undefined
  }
  const tenant = customDomains.get(h)
  return tenant ? { surface: 'status', tenant } : undefined
}

interface Entry { body: string; status: number; headers: [string, string][]; storedAt: number; tag: string }

function directives(cacheControl: string | null) {
  const get = (name: string) => Number(cacheControl?.match(new RegExp(`${name}=(\\d+)`))?.[1] ?? 0)
  const forbidden = /private|no-store/.test(cacheControl ?? '')
  return { fresh: forbidden ? 0 : get('s-maxage'), stale: forbidden ? 0 : get('stale-while-revalidate') }
}

export function createEdge({ origin, customDomains, now = Date.now }: EdgeOptions) {
  const cache = new Map<string, Entry>()
  const app = new Hono()

  async function fetchAndStore(route: Route, req: Request, key: string) {
    const res = await origin(route, req)
    const { fresh } = directives(res.headers.get('cache-control'))
    // Never store errors or anything that sets a cookie: that is how one user gets another's session.
    if (req.method !== 'GET' || res.status !== 200 || !fresh || res.headers.has('set-cookie')) return res
    const body = await res.text()
    cache.set(key, {
      body, status: res.status, headers: [...res.headers], storedAt: now(),
      tag: route.tenant ? `tenant:${route.tenant}` : `surface:${route.surface}`,
    })
    return new Response(body, res)
  }

  app.post('/__purge/:tag', (c) => {
    // In production this endpoint is the CDN's API, called with a secret by your backend.
    let purged = 0
    for (const [key, entry] of cache) if (entry.tag === c.req.param('tag')) { cache.delete(key); purged++ }
    return c.json({ purged })
  })

  app.all('*', async (c) => {
    const route = resolveHost(c.req.header('host') ?? '', customDomains)
    if (!route) return c.text('Unknown host', 404)

    // Internal headers are ours alone: drop whatever the client sent before setting them.
    const headers = new Headers(c.req.raw.headers)
    headers.delete('x-tenant')
    if (route.tenant) headers.set('x-tenant', route.tenant)
    const req = new Request(c.req.raw, { headers })

    const url = new URL(c.req.url)
    const key = `${route.surface}|${route.tenant ?? ''}|${url.pathname}${url.search}`
    const cacheable = req.method === 'GET' && !['app', 'api'].includes(route.surface)
    const hit = cacheable ? cache.get(key) : undefined

    if (hit) {
      const age = (now() - hit.storedAt) / 1000
      const { fresh, stale } = directives(new Headers(hit.headers).get('cache-control'))
      if (age < fresh + stale) {
        const isFresh = age < fresh
        // Stale: answer instantly and refresh behind the user's back.
        if (!isFresh) void fetchAndStore(route, req, key).catch(() => {})
        const res = new Response(hit.body, { status: hit.status, headers: hit.headers })
        res.headers.set('x-cache', isFresh ? 'HIT' : 'STALE')
        res.headers.set('age', String(Math.floor(age)))
        return res
      }
    }
    const stored = await fetchAndStore(route, req, key)
    const res = new Response(stored.body, stored)
    res.headers.set('x-cache', cacheable ? 'MISS' : 'BYPASS')
    return res
  })

  return app
}
