import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from '../src/app.ts'
import { ApiError, createClient } from '../src/client.ts'

const setup = () => {
  const app = createApp()
  const fetcher = (path: string, init?: RequestInit) => app.request(path, init)
  return { app, acme: createClient(fetcher, 'acme-token'), globex: createClient(fetcher, 'globex-token') }
}
const input = { name: 'Homepage', url: 'https://acme.example' }
const isProblem = (status: number) => (e: unknown) => e instanceof ApiError && e.problem.status === status

test('create then read through the typed client', async () => {
  const { acme } = setup()
  const m = await acme.createMonitor(input)
  assert.equal(m.intervalSeconds, 60)
  assert.deepEqual(await acme.getMonitor(m.id), m)
})

test('validation errors name the field', async () => {
  const { acme } = setup()
  await assert.rejects(acme.createMonitor({ ...input, url: 'http://acme.example' }), (e) => {
    assert.ok(e instanceof ApiError)
    assert.equal(e.problem.errors?.[0]?.field, 'url')
    return true
  })
})

test('missing or bad token is 401 problem+json with a request id', async () => {
  const { app } = setup()
  const res = await app.request('/v1/monitors')
  assert.equal(res.status, 401)
  assert.equal(res.headers.get('content-type'), 'application/problem+json')
  assert.equal(((await res.json()) as { requestId: string }).requestId, res.headers.get('x-request-id'))
})

test('another tenant gets 404, not 403', async () => {
  const { acme, globex } = setup()
  const m = await acme.createMonitor(input)
  await assert.rejects(globex.getMonitor(m.id), isProblem(404))
})

test('retrying with the same key does not create twice', async () => {
  const { acme } = setup()
  const a = await acme.createMonitor(input, 'key-1')
  const b = await acme.createMonitor(input, 'key-1')
  assert.equal(a.id, b.id)
  assert.equal((await acme.listMonitors()).items.length, 1)
  await assert.rejects(acme.createMonitor({ ...input, name: 'Other' }, 'key-1'), isProblem(409))
})

test('cursor pagination visits every row once', async () => {
  const { acme } = setup()
  for (let i = 0; i < 5; i++) await acme.createMonitor({ ...input, name: `m${i}` })
  const names: string[] = []
  let cursor: string | null = ''
  while (cursor !== null) {
    const page = await acme.listMonitors(cursor, 2)
    names.push(...page.items.map((m) => m.name))
    cursor = page.nextCursor
  }
  assert.deepEqual(names, ['m0', 'm1', 'm2', 'm3', 'm4'])
})

test('SSE replays missed events for the right tenant only', async () => {
  const { app, acme, globex } = setup()
  await globex.createMonitor({ ...input, name: 'secret' })
  await acme.createMonitor(input)
  const res = await app.request('/v1/events', { headers: { authorization: 'Bearer acme-token', 'last-event-id': '0' } })
  const reader = res.body!.getReader()
  const text = new TextDecoder().decode((await reader.read()).value)
  await reader.cancel()
  assert.match(text, /event: monitor.created/)
  assert.match(text, /Homepage/)
  assert.doesNotMatch(text, /secret/)
})
