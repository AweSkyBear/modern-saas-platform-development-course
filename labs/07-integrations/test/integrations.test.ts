import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiKeys } from '../src/api-keys.ts'
import { RETRY_DELAYS, WebhookService, isAllowedUrl, verifyWebhook } from '../src/webhooks.ts'

const secret = `whsec_${Buffer.from('0123456789abcdef01234567').toString('base64')}`
function setup(respond: (n: number) => number) {
  let t = 1_800_000_000_000
  const sent: { headers: Record<string, string>; body: string }[] = []
  const service = new WebhookService(async (_url, init) => {
    sent.push(init)
    return { status: respond(sent.length) }
  }, () => t)
  return { service, sent, now: () => t, advance: (ms: number) => (t += ms) }
}

test('API keys: hashed, scoped and revocable', () => {
  const keys = new ApiKeys()
  const { id, secret: key } = keys.create('acme', ['monitors:read'])
  assert.match(key, /^beacon_live_/)
  assert.deepEqual(keys.authenticate(key, 'monitors:read'), { ok: true, orgId: 'acme' })
  assert.deepEqual(keys.authenticate(key, 'monitors:write'), { ok: false, status: 403 })
  keys.revoke('globex', id) // another tenant cannot revoke it
  assert.equal(keys.authenticate(key, 'monitors:read').ok, true)
  keys.revoke('acme', id)
  assert.deepEqual(keys.authenticate(key, 'monitors:read'), { ok: false, status: 401 })
})

test('deliveries are signed and tampering is detected', async () => {
  const { service, sent, now } = setup(() => 200)
  service.register('acme', 'https://acme.example/hook', ['a'], secret)
  service.publish('acme', 'a', { x: 1 })
  await service.deliverDue()
  const { headers, body } = sent[0]!
  assert.equal(verifyWebhook(secret, headers, body, now() / 1000), true)
  assert.equal(verifyWebhook(secret, headers, body + ' ', now() / 1000), false)
  assert.equal(verifyWebhook(secret, headers, body, now() / 1000 + 600), false)
  assert.equal(verifyWebhook(secret, {}, body, now() / 1000), false)
})

test('failures retry on schedule with a stable id', async () => {
  const { service, sent, advance } = setup((n) => (n < 3 ? 500 : 200))
  service.register('acme', 'https://acme.example/hook', ['a'], secret)
  service.publish('acme', 'a', {})
  await service.deliverDue()
  await service.deliverDue()
  assert.equal(sent.length, 1) // not due yet
  advance(RETRY_DELAYS[0]!)
  await service.deliverDue()
  advance(RETRY_DELAYS[1]!)
  await service.deliverDue()
  assert.equal(service.deliveries[0]!.status, 'delivered')
  assert.equal(new Set(sent.map((s) => s.headers['webhook-id'])).size, 1)
})

test('an endpoint that keeps failing is disabled', async () => {
  const { service, advance } = setup(() => 500)
  const endpoint = service.register('acme', 'https://acme.example/hook', ['a'], secret)
  for (let i = 0; i < 5; i++) service.publish('acme', 'a', { i })
  for (const delay of [0, ...RETRY_DELAYS]) {
    advance(delay)
    await service.deliverDue()
  }
  assert.equal(endpoint.disabled, true)
  service.publish('acme', 'a', {})
  assert.equal(service.deliveries.length, 5)
})

test('events stay inside their tenant and subscription', () => {
  const { service } = setup(() => 200)
  service.register('acme', 'https://acme.example/hook', ['a'], secret)
  service.publish('globex', 'a', {})
  service.publish('acme', 'b', {})
  assert.equal(service.deliveries.length, 0)
})

test('internal and insecure URLs are refused', () => {
  const bad = ['http://x.example', 'https://localhost/x', 'https://127.0.0.1', 'https://2130706433/', 'https://169.254.169.254/latest', 'https://10.1.2.3', 'https://[::1]/', 'nope']
  for (const url of bad) assert.equal(isAllowedUrl(url), false, url)
  assert.equal(isAllowedUrl('https://hooks.acme.example/x'), true)
})
