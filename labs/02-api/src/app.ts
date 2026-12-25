// The request pipeline: request id -> auth -> validation -> handler -> problem details.
import { Hono } from 'hono'
import type { Context } from 'hono'
import { streamSSE } from 'hono/streaming'
import { createHash, randomUUID } from 'node:crypto'
import { MonitorInput } from './contract.ts'
import type { Monitor, Problem } from './contract.ts'

type Env = { Variables: { requestId: string; orgId: string } }
type Stored = Monitor & { orgId: string; seq: number }
type Event = { id: number; orgId: string; type: string; data: unknown }

/** Demo tokens. Module 05 replaces this with real sessions. */
const TOKENS: Record<string, string> = { 'acme-token': 'acme', 'globex-token': 'globex' }

export function createApp() {
  const app = new Hono<Env>()
  const monitors: Stored[] = []
  const idempotency = new Map<string, { hash: string; status: 201; body: Monitor }>()
  const events: Event[] = []
  const listeners = new Set<() => void>()
  let seq = 0

  const problem = (c: Context<Env>, status: 400 | 401 | 404 | 409 | 422 | 500, title: string, extra: Partial<Problem> = {}) =>
    c.body(
      JSON.stringify({ type: `/problems/${title.toLowerCase().replaceAll(' ', '-')}`, title, status, requestId: c.get('requestId'), ...extra }),
      status,
      { 'content-type': 'application/problem+json' },
    )

  function publish(orgId: string, type: string, data: unknown) {
    events.push({ id: events.length + 1, orgId, type, data })
    for (const wake of listeners) wake()
  }

  app.use('*', async (c, next) => {
    c.set('requestId', randomUUID())
    await next()
    c.res.headers.set('x-request-id', c.get('requestId'))
  })
  app.use('/v1/*', async (c, next) => {
    const orgId = TOKENS[c.req.header('authorization')?.replace(/^Bearer /, '') ?? '']
    if (!orgId) return problem(c, 401, 'Unauthenticated')
    c.set('orgId', orgId) // the ONLY place the tenant comes from
    await next()
  })

  app.post('/v1/monitors', async (c) => {
    const raw = await c.req.text()
    let json: unknown
    try { json = JSON.parse(raw) } catch { return problem(c, 400, 'Malformed JSON') }
    const parsed = MonitorInput.safeParse(json)
    if (!parsed.success) {
      return problem(c, 422, 'Validation failed', {
        errors: parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      })
    }
    const header = c.req.header('idempotency-key')
    const key = header && `${c.get('orgId')}:${header}`
    const hash = createHash('sha256').update(raw).digest('hex')
    const seen = key ? idempotency.get(key) : undefined
    if (seen) {
      if (seen.hash !== hash) return problem(c, 409, 'Idempotency key reused')
      return c.json(seen.body, seen.status, { 'idempotent-replay': 'true' })
    }
    const monitor: Monitor = { id: `mon_${randomUUID()}`, ...parsed.data, createdAt: new Date().toISOString() }
    monitors.push({ ...monitor, orgId: c.get('orgId'), seq: ++seq })
    if (key) idempotency.set(key, { hash, status: 201, body: monitor })
    publish(c.get('orgId'), 'monitor.created', monitor)
    return c.json(monitor, 201, { location: `/v1/monitors/${monitor.id}` })
  })

  const toDto = ({ orgId: _org, seq: _seq, ...dto }: Stored): Monitor => dto

  app.get('/v1/monitors', (c) => {
    const limit = Math.min(Math.max(Number(c.req.query('limit')) || 20, 1), 100)
    const after = Number(Buffer.from(c.req.query('cursor') ?? '', 'base64url').toString()) || 0
    const rows = monitors.filter((m) => m.orgId === c.get('orgId') && m.seq > after).slice(0, limit + 1)
    const page = rows.slice(0, limit)
    const nextCursor = rows.length > limit ? Buffer.from(String(page.at(-1)!.seq)).toString('base64url') : null
    return c.json({ items: page.map(toDto), nextCursor })
  })

  app.get('/v1/monitors/:id', (c) => {
    const m = monitors.find((x) => x.id === c.req.param('id') && x.orgId === c.get('orgId'))
    return m ? c.json(toDto(m)) : problem(c, 404, 'Not found')
  })

  // Live updates. Last-Event-ID lets a reconnecting browser catch up on what it missed.
  app.get('/v1/events', (c) =>
    streamSSE(c, async (stream) => {
      let last = Number(c.req.header('last-event-id') ?? events.length)
      let open = true
      let wake = () => {}
      stream.onAbort(() => { open = false; wake() })
      const notify = () => wake()
      listeners.add(notify)
      try {
        while (open) {
          const waiting = new Promise<void>((r) => (wake = r)) // subscribe before reading: no lost wake-ups
          const fresh = events.filter((e) => e.id > last)
          for (const e of fresh) {
            last = e.id
            if (e.orgId === c.get('orgId')) await stream.writeSSE({ id: String(e.id), event: e.type, data: JSON.stringify(e.data) })
          }
          if (open) await waiting
        }
      } finally {
        listeners.delete(notify)
      }
    }),
  )

  app.notFound((c) => problem(c, 404, 'Not found'))
  app.onError((err, c) => {
    console.error(c.get('requestId'), err)
    return problem(c, 500, 'Internal error') // details go to the log, never to the client
  })
  return app
}
