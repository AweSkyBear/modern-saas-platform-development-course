// A stand-in for Stripe: it owns subscription state and sends signed events about it.
import { randomUUID } from 'node:crypto'
import { sign } from './signature.ts'
import type { PlanId, Subscription, SubscriptionStatus } from './entitlements.ts'

export class FakeStripe {
  readonly #subs = new Map<string, Subscription>()
  readonly #secret: string
  readonly #now: () => number
  constructor(secret: string, now: () => number = Date.now) { this.#secret = secret; this.#now = now }

  async getSubscription(id: string) { return structuredClone(this.#subs.get(id)) }

  /** Changes state and returns the webhook the provider would deliver. */
  set(id: string, orgId: string, plan: PlanId, status: SubscriptionStatus) {
    const pastDueSince = status === 'past_due' ? (this.#subs.get(id)?.pastDueSince ?? this.#now()) : undefined
    this.#subs.set(id, { id, orgId, plan, status, pastDueSince })
    return this.event('customer.subscription.updated', id)
  }
  event(type: string, objectId: string) {
    const body = JSON.stringify({ id: `evt_${randomUUID()}`, type, data: { object: { id: objectId } } })
    return { body, signature: sign(this.#secret, body, Math.floor(this.#now() / 1000)) }
  }
}
