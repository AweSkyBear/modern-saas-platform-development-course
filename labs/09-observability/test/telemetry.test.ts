import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from '../src/app.ts'
import { createLogger } from '../src/context.ts'
import { burnRate, shouldPage } from '../src/metrics.ts'

function setup() {
  const lines: Record<string, unknown>[] = []
  return { app: createApp((l) => lines.push(JSON.parse(l))), lines }
}

test('concurrent requests keep their own context', async () => {
  const { app, lines } = setup()
  await Promise.all(['acme', 'globex'].map((org) =>
    app.request(`/monitors/${org}-1`, { headers: { 'x-demo-org': org, 'x-request-id': `req-${org}-1` } })))
  const loaded = lines.filter((l) => l.msg === 'monitor loaded')
  assert.equal(loaded.length, 2)
  for (const l of loaded) {
    assert.equal(l.monitorId, `${l.orgId}-1`)
    assert.equal(l.requestId, `req-${l.orgId}-1`)
  }
})

test('errors return a request id you can search the logs for', async () => {
  const { app, lines } = setup()
  const res = await app.request('/boom')
  const body = (await res.json()) as { error: string; requestId: string }
  assert.equal(res.status, 500)
  assert.equal(body.error, 'Internal error') // no internals leaked
  assert.equal(lines.find((l) => l.level === 'error')?.requestId, body.requestId)
})

test('metrics use the route pattern, so cardinality stays bounded', async () => {
  const { app } = setup()
  for (let i = 0; i < 20; i++) await app.request(`/monitors/${i}`)
  const text = await (await app.request('/metrics')).text()
  assert.match(text, /http_request_duration_seconds_count\{method="GET",route="\/monitors\/:id",status="2xx"\} 20/)
  assert.doesNotMatch(text, /monitors\/7/)
})

test('a hostile request id is replaced', async () => {
  const { app } = setup()
  const res = await app.request('/monitors/1', { headers: { 'x-request-id': 'x y"z' } })
  assert.match(res.headers.get('x-request-id')!, /^[0-9a-f-]{36}$/)
})

test('secrets are redacted', () => {
  let line = ''
  createLogger((l) => (line = l)).info('login', { email: 'a@b.example', password: 'hunter2', accessToken: 'x' })
  assert.doesNotMatch(line, /hunter2|"x"/)
})

test('burn rate and paging', () => {
  assert.ok(Math.abs(burnRate(1, 1000, 0.999) - 1) < 1e-9)
  assert.equal(burnRate(0, 0, 0.999), 0)
  const bad = { errors: 20, total: 1000 }
  const good = { errors: 0, total: 1000 }
  assert.equal(shouldPage(bad, bad), true)
  assert.equal(shouldPage(bad, good), false) // already recovered
  assert.equal(shouldPage(good, bad), false) // just a blip
})
