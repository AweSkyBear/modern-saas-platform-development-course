import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from '../src/app.ts'
import { GRACE_MS, PLANS } from '../src/entitlements.ts'
import type { Entitlements } from '../src/entitlements.ts'
import { FakeStripe } from '../src/provider.ts'
import { sign, verify } from '../src/signature.ts'

function setup() {
  let t = 1_800_000_000_000
  const stripe = new FakeStripe('whsec_test', () => t)
  const { app, overrides } = createApp({ webhookSecret: 'whsec_test', getSubscription: (id) => stripe.getSubscription(id), now: () => t })
  const deliver = (e: { body: string; signature: string }) =>
    app.request('/webhooks/billing', { method: 'POST', body: e.body, headers: { 'stripe-signature': e.signature } })
  const entitlements = async () => (await (await app.request('/acme/entitlements')).json()) as Entitlements
  return { app, stripe, overrides, deliver, entitlements, advance: (ms: number) => (t += ms) }
}

test('signature: valid, tampered, replayed and rotated', () => {
  const header = sign('s', 'body', 1000)
  assert.equal(verify('s', 'body', header, 1000), true)
  assert.equal(verify('s', 'body!', header, 1000), false)
  assert.equal(verify('s', 'body', header, 2000), false)
  assert.equal(verify('s', 'body', `${header},v1=00ff`, 1000), true)
  assert.equal(verify('s', 'body', 'garbage', 1000), false)
})

test('an unsigned webhook changes nothing', async () => {
  const { stripe, deliver, entitlements } = setup()
  const e = stripe.set('sub_1', 'acme', 'business', 'active')
  assert.equal((await deliver({ ...e, signature: 't=1,v1=00' })).status, 400)
  assert.deepEqual(await entitlements(), PLANS.free)
})

test('upgrading unlocks entitlements, cancelling removes them', async () => {
  const { stripe, deliver, entitlements } = setup()
  await deliver(stripe.set('sub_1', 'acme', 'team', 'active'))
  assert.deepEqual(await entitlements(), PLANS.team)
  await deliver(stripe.set('sub_1', 'acme', 'team', 'canceled'))
  assert.deepEqual(await entitlements(), PLANS.free)
})

test('out-of-order delivery still ends in the latest state', async () => {
  const { stripe, deliver, entitlements } = setup()
  const first = stripe.set('sub_1', 'acme', 'team', 'active')
  const second = stripe.set('sub_1', 'acme', 'business', 'active')
  await deliver(second)
  await deliver(first)
  assert.deepEqual(await entitlements(), PLANS.business)
})

test('duplicate events are acknowledged and ignored', async () => {
  const { stripe, deliver } = setup()
  const e = stripe.set('sub_1', 'acme', 'team', 'active')
  await deliver(e)
  assert.deepEqual(await (await deliver(e)).json(), { received: true, duplicate: true })
})

test('a failed payment keeps access during the grace period only', async () => {
  const { stripe, deliver, entitlements, advance } = setup()
  await deliver(stripe.set('sub_1', 'acme', 'team', 'past_due'))
  assert.equal((await entitlements()).monitors, 50)
  advance(GRACE_MS + 1)
  assert.equal((await entitlements()).monitors, 3)
})

test('limits are enforced on the server and overrides win', async () => {
  const { app, overrides } = setup()
  const create = () => app.request('/acme/monitors', { method: 'POST' })
  for (let i = 0; i < 3; i++) assert.equal((await create()).status, 201)
  const blocked = await create()
  assert.equal(blocked.status, 402)
  assert.equal(((await blocked.json()) as { limit: number }).limit, 3)
  overrides.set('acme', { monitors: 10 })
  assert.equal((await create()).status, 201)
})
