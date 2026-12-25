import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { backoffMs, claim, createDb, enqueue, runOne } from '../src/queue.ts'
import { Cache, tenantKey } from '../src/cache.ts'

let db: PGlite
beforeEach(async () => {
  db ??= await createDb()
  await db.exec('truncate jobs')
})
const later = (ms: number) => new Date(Date.now() + ms)
const status = async () => (await db.query<{ status: string }>('select status from jobs')).rows[0]?.status

test('a job runs once and is marked done', async () => {
  const ran: unknown[] = []
  await enqueue(db, 'acme', 'email', { to: 'a@acme.example' })
  const handlers = { email: async (j: { payload: unknown }) => { ran.push(j.payload) } }
  assert.equal(await runOne(db, handlers, later(1000)), 'done')
  assert.equal(await runOne(db, handlers, later(1000)), undefined)
  assert.deepEqual(ran, [{ to: 'a@acme.example' }])
})

test('failures retry with a delay, then go to the dead letter state', async () => {
  await enqueue(db, 'acme', 'email', {}, { maxAttempts: 2 })
  const handlers = { email: async () => { throw new Error('smtp down') } }
  assert.equal(await runOne(db, handlers, later(1000)), 'retry')
  assert.equal(await runOne(db, handlers, later(120_000)), 'dead')
  assert.equal(await status(), 'dead')
})

test('a job whose worker crashed is claimed again after the lease', async () => {
  await enqueue(db, 'acme', 'email', {})
  assert.ok(await claim(db, later(1000)))
  assert.equal(await claim(db, later(2000)), undefined)
  assert.equal((await claim(db, later(60_000)))?.attempts, 2)
})

test('dedupe keys make enqueueing idempotent', async () => {
  assert.ok(await enqueue(db, 'acme', 'email', {}, { dedupeKey: 'welcome:u1' }))
  assert.equal(await enqueue(db, 'acme', 'email', {}, { dedupeKey: 'welcome:u1' }), undefined)
})

test('a rolled back transaction leaves no job behind', async () => {
  await assert.rejects(db.transaction(async (tx) => {
    await enqueue(tx, 'acme', 'email', {})
    throw new Error('payment failed')
  }))
  assert.equal(await status(), undefined)
})

test('backoff grows, is capped and is jittered', () => {
  assert.equal(backoffMs(1, () => 1), 1000)
  assert.equal(backoffMs(4, () => 1), 8000)
  assert.equal(backoffMs(20, () => 1), 60_000)
  assert.equal(backoffMs(4, () => 0.5), 4000)
})

test('cache: TTL, single-flight, and tenant-scoped keys', async () => {
  let now = 0
  let loads = 0
  const cache = new Cache(() => now)
  const load = async () => ++loads
  const key = tenantKey('acme', 'plan')
  await Promise.all([cache.get(key, 1000, load), cache.get(key, 1000, load)])
  assert.equal(loads, 1)
  now = 1500
  assert.equal(await cache.get(key, 1000, load), 2)
  assert.notEqual(key, tenantKey('globex', 'plan'))
})

test('cache: invalidating during a load does not store the old value', async () => {
  const cache = new Cache(() => 0)
  let finish = (_: string) => {}
  const slow = cache.get('k', 1000, () => new Promise<string>((r) => (finish = r)))
  cache.invalidate('k')
  finish('old')
  assert.equal(await slow, 'old')
  assert.equal(await cache.get('k', 1000, async () => 'new'), 'new')
})
