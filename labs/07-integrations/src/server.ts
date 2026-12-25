import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { randomBytes } from 'node:crypto'
import { ApiKeys } from './api-keys.ts'
import { WebhookService, verifyWebhook } from './webhooks.ts'

const keys = new ApiKeys()
const secret = `whsec_${randomBytes(24).toString('base64')}`
const port = Number(process.env.PORT ?? 3000)

// Demo transport: everything addressed to customer.example lands on this server's /customer route.
const service = new WebhookService((_url, init) =>
  fetch(`http://localhost:${port}/customer`, { ...init, signal: AbortSignal.timeout(5000), redirect: 'manual' }))
service.register('acme', 'https://customer.example/hooks', ['monitor.created'], secret)

const app = new Hono()
app.post('/v1/monitors', async (c) => {
  const auth = keys.authenticate(c.req.header('authorization')?.replace(/^Bearer /, '') ?? '', 'monitors:write')
  if (!auth.ok) return c.json({ error: 'Not allowed' }, auth.status)
  const monitor = { id: `mon_${Date.now()}`, name: 'Homepage' }
  service.publish(auth.orgId, 'monitor.created', monitor)
  return c.json(monitor, 201)
})
app.get('/v1/deliveries', (c) => c.json(service.deliveries.map(({ body: _body, ...d }) => d)))
app.post('/customer', async (c) => {
  const body = await c.req.text()
  const ok = verifyWebhook(secret, c.req.header(), body, Date.now() / 1000)
  console.log(`[customer] signature ${ok ? 'valid' : 'INVALID'}: ${body}`)
  return c.body(null, ok ? 204 : 400)
})

async function work() {
  await service.deliverDue()
  setTimeout(work, 500)
}
void work()
serve({ fetch: app.fetch, port }, () => console.log(`API key (shown once): ${keys.create('acme', ['monitors:read', 'monitors:write']).secret}`))
