// The "origins" behind the edge. In real life: a static host, your app host and your API.
import type { Origin } from './edge.ts'

export function createOrigin() {
  let renders = 0
  const origin: Origin = async (route, req) => {
    renders++
    const html = (title: string, cacheControl: string) =>
      new Response(`<!doctype html><title>${title}</title><h1>${title}</h1><p>render #${renders}</p>`, {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cacheControl },
      })
    switch (route.surface) {
      case 'marketing':
      case 'docs':
        return html(`Beacon ${route.surface}`, 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400')
      case 'status':
        return html(`${req.headers.get('x-tenant')} status`, 'public, max-age=0, s-maxage=10, stale-while-revalidate=60')
      case 'app':
        return html('Beacon app', 'private, no-cache')
      case 'api':
        return Response.json({ render: renders }, { headers: { 'cache-control': 'private, no-store' } })
    }
  }
  return { origin, renders: () => renders }
}
