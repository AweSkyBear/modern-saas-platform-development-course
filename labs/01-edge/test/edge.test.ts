import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEdge, resolveHost } from '../src/edge.ts'
import type { Origin } from '../src/edge.ts'
import { createOrigin } from '../src/origin.ts'

function setup(custom?: Origin) {
  let t = 0
  const { origin, renders } = createOrigin()
  const edge = createEdge({
    origin: custom ?? origin, now: () => t, customDomains: new Map([['status.acme.example', 'acme']]),
  })
  const get = (host: string, path = '/', headers: Record<string, string> = {}) =>
    edge.request(path, { headers: { host, ...headers } })
  return { edge, get, renders, advance: (s: number) => (t += s * 1000) }
}

test('hostnames map to surfaces and tenants', () => {
  const custom = new Map([['status.acme.example', 'acme']])
  assert.deepEqual(resolveHost('app.beacon.example:3000', custom), { surface: 'app' })
  assert.deepEqual(resolveHost('globex.beaconstatus.example', custom), { surface: 'status', tenant: 'globex' })
  assert.deepEqual(resolveHost('status.acme.example', custom), { surface: 'status', tenant: 'acme' })
  assert.equal(resolveHost('evil.example', custom), undefined)
  assert.equal(resolveHost('a.b.beaconstatus.example', custom), undefined)
})

test('public pages: MISS, HIT, then STALE while revalidating', async () => {
  const { get, renders, advance } = setup()
  const host = 'acme.beaconstatus.example'
  assert.equal((await get(host)).headers.get('x-cache'), 'MISS')
  assert.equal((await get(host)).headers.get('x-cache'), 'HIT')
  assert.equal(renders(), 1)
  advance(20)
  assert.equal((await get(host)).headers.get('x-cache'), 'STALE')
  await new Promise((r) => setImmediate(r))
  assert.equal(renders(), 2)
  assert.equal((await get(host)).headers.get('x-cache'), 'HIT')
})

test('tenants never share a cache entry', async () => {
  const { get } = setup()
  assert.match(await (await get('acme.beaconstatus.example')).text(), /acme status/)
  assert.match(await (await get('globex.beaconstatus.example')).text(), /globex status/)
})

test('app and API responses are never cached', async () => {
  const { get, renders } = setup()
  for (const host of ['app.beacon.example', 'api.beacon.example']) {
    await get(host)
    assert.equal((await get(host)).headers.get('x-cache'), 'BYPASS')
  }
  assert.equal(renders(), 4)
})

test('a spoofed x-tenant header is ignored', async () => {
  const { get } = setup()
  assert.match(await (await get('acme.beaconstatus.example', '/', { 'x-tenant': 'globex' })).text(), /acme status/)
})

test('responses that set cookies are not stored', async () => {
  let calls = 0
  const { get } = setup(async () => {
    calls++
    return new Response('hi', { headers: { 'cache-control': 's-maxage=60', 'set-cookie': 'sid=1' } })
  })
  await get('beacon.example')
  await get('beacon.example')
  assert.equal(calls, 2)
})

test('purging a tag refreshes one tenant only', async () => {
  const { edge, get } = setup()
  await get('acme.beaconstatus.example')
  await get('globex.beaconstatus.example')
  const res = await edge.request('/__purge/tenant:acme', { method: 'POST' })
  assert.deepEqual(await res.json(), { purged: 1 })
  assert.equal((await get('acme.beaconstatus.example')).headers.get('x-cache'), 'MISS')
  assert.equal((await get('globex.beaconstatus.example')).headers.get('x-cache'), 'HIT')
})
