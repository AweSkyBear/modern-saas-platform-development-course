import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { FakeStripe } from './provider.ts'
import type { PlanId, SubscriptionStatus } from './entitlements.ts'

const secret = process.env.WEBHOOK_SECRET ?? 'whsec_local_demo'
const stripe = new FakeStripe(secret)
const { app } = createApp({ webhookSecret: secret, getSubscription: (id) => stripe.getSubscription(id) })

// Demo control: pretend something happened at the payment provider.
app.post('/demo/:org/:plan/:status', async (c) => {
  const { org, plan, status } = c.req.param()
  const { body, signature } = stripe.set(`sub_${org}`, org, plan as PlanId, status as SubscriptionStatus)
  return app.request('/webhooks/billing', { method: 'POST', body, headers: { 'stripe-signature': signature } })
})

const port = Number(process.env.PORT ?? 3000)
serve({ fetch: app.fetch, port }, () => console.log(`Billing lab on http://localhost:${port}/acme/entitlements`))
