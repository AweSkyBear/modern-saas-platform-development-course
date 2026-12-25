import { Hono } from 'hono'
import { resolve } from './entitlements.ts'
import type { Entitlements, Subscription } from './entitlements.ts'
import { verify } from './signature.ts'

export interface Options {
  webhookSecret: string
  getSubscription: (id: string) => Promise<Subscription | undefined>
  now?: () => number
}

export function createApp({ webhookSecret, getSubscription, now = Date.now }: Options) {
  const app = new Hono()
  const processed = new Set<string>() // a table with a unique event id in real life
  const subscriptions = new Map<string, Subscription>() // our local copy, by org
  const overrides = new Map<string, Partial<Entitlements>>()
  const monitors = new Map<string, number>()
  const entitlements = (org: string) => resolve(subscriptions.get(org), overrides.get(org) ?? {}, now())

  app.post('/webhooks/billing', async (c) => {
    const raw = await c.req.text() // the RAW body: re-serialized JSON would not match the signature
    if (!verify(webhookSecret, raw, c.req.header('stripe-signature') ?? '', now() / 1000)) {
      return c.json({ error: 'Bad signature' }, 400)
    }
    const event = JSON.parse(raw) as { id: string; type: string; data: { object: { id: string } } }
    if (processed.has(event.id)) return c.json({ received: true, duplicate: true })
    if (event.type.startsWith('customer.subscription.')) {
      // Events can arrive late or out of order, so treat them as "something changed" and fetch the truth.
      const sub = await getSubscription(event.data.object.id)
      if (sub) subscriptions.set(sub.orgId, sub)
    }
    processed.add(event.id) // last: if anything above throws we answer 500 and the provider retries
    return c.json({ received: true })
  })

  // Tenant in the URL for demo purposes only; module 05 shows how to derive it from the session.
  app.get('/:org/entitlements', (c) => c.json(entitlements(c.req.param('org'))))

  app.post('/:org/monitors', (c) => {
    const org = c.req.param('org')
    const used = monitors.get(org) ?? 0
    const limit = entitlements(org).monitors
    if (used >= limit) return c.json({ error: 'Plan limit reached', entitlement: 'monitors', used, limit, upgradeUrl: '/settings/billing' }, 402)
    monitors.set(org, used + 1)
    return c.json({ used: used + 1, limit }, 201)
  })

  return { app, overrides }
}
