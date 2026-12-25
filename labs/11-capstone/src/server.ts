// Composition root: real dependencies, the worker loops and the demo-only controls.
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { randomBytes, randomUUID } from 'node:crypto'
import { createApp, signBilling } from './app.ts'
import { createDb } from './db.ts'
import { runChecks, runJob } from './worker.ts'

const port = Number(process.env.PORT ?? 3000)
const webhookSecret = process.env.BILLING_WEBHOOK_SECRET ?? randomBytes(24).toString('hex')
const db = await createDb(process.env.DATA_DIR) // unset = in memory, gone on restart
const { app, allow } = createApp({
  db,
  webhookSecret,
  log: (line) => console.log(JSON.stringify(line)),
  sendLoginLink: (email, token) => console.log(`\n[email to ${email}] http://localhost:${port}/#token=${token}\n`),
})

// ---- Demo controls: a pretend outage and a pretend checkout. Delete these in a real product. ----
const down = new Set<string>()
app.post('/api/orgs/:org/demo/outage', allow('monitor:write'), async (c) => {
  const { url } = await c.req.json<{ url: string }>()
  if (!down.delete(url)) down.add(url)
  return c.json({ down: down.has(url) })
})
app.post('/api/orgs/:org/demo/checkout', allow('billing:manage'), (c) => {
  const body = JSON.stringify({ id: `evt_${randomUUID()}`, orgId: c.get('org').id, plan: c.get('org').plan === 'free' ? 'team' : 'free' })
  return app.request('/webhooks/billing', { method: 'POST', body, headers: { 'x-signature': signBilling(webhookSecret, body) } })
})
app.get('/*', serveStatic({ root: './public' }))

// ---- Worker loops. In production this is a separate process. ----
const loop = (fn: () => Promise<unknown>, ms: number) => {
  const tick = () => void fn().catch((e) => console.error(e)).finally(() => setTimeout(tick, ms))
  tick()
}
loop(() => runChecks(db, async (url) => !down.has(url)), 2000) // simulated probe: see exercise 3
loop(() => runJob(db, async (to, subject) => console.log(`[email to ${to}] ${subject}`)), 500)

serve({ fetch: app.fetch, port }, () => console.log(`Beacon on http://localhost:${port}`))
