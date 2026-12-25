import { Hono } from 'hono'
import { routePath } from 'hono/route'
import { randomUUID } from 'node:crypto'
import { context, createLogger } from './context.ts'
import type { Sink } from './context.ts'
import { Metrics } from './metrics.ts'

export function createApp(sink?: Sink) {
  const app = new Hono()
  const log = createLogger(sink)
  const metrics = new Metrics()

  app.use('*', async (c, next) => {
    const incoming = c.req.header('x-request-id') ?? ''
    // Accept an upstream id only if it looks like one: it ends up in our logs.
    const requestId = /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID()
    const start = performance.now()
    await context.run({ requestId, orgId: c.req.header('x-demo-org') }, async () => {
      await next()
      const seconds = (performance.now() - start) / 1000
      const route = routePath(c, -1) // '/monitors/:id', not '/monitors/42'
      metrics.observe(c.req.method, route, c.res.status, seconds)
      c.res.headers.set('x-request-id', requestId)
      // One wide event per request answers most questions on its own.
      log.info('request', { method: c.req.method, route, status: c.res.status, durationMs: Math.round(seconds * 1000) })
    })
  })

  app.get('/monitors/:id', async (c) => {
    await loadMonitor(c.req.param('id'))
    return c.json({ id: c.req.param('id') })
  })
  app.get('/boom', () => { throw new Error('database exploded') })
  // Internal only: put this on a private port or behind auth in production.
  app.get('/metrics', (c) => c.text(metrics.render()))

  app.onError((err, c) => {
    log.error('unhandled', { error: err.message, stack: err.stack })
    return c.json({ error: 'Internal error', requestId: context.getStore()?.requestId }, 500)
  })

  async function loadMonitor(id: string) {
    await new Promise((r) => setTimeout(r, 2))
    log.info('monitor loaded', { monitorId: id }) // no request id passed in, yet it will be logged
  }
  return app
}
