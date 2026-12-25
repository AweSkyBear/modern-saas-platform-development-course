import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { createApp, signBilling } from '../src/app.ts'
import { createDb } from '../src/db.ts'
import { runChecks, runJob } from '../src/worker.ts'

let db: PGlite
let app: ReturnType<typeof createApp>['app']
const inbox = new Map<string, string>()

beforeEach(async () => {
  db = await createDb()
  app = createApp({ db, webhookSecret: 'test', sendLoginLink: (email, token) => { inbox.set(email, token) } }).app
})

async function login(email: string) {
  const call = (method: string, path: string, body?: unknown, headers = {}) =>
    app.request(path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined })
  await call('POST', '/api/login', { email })
  const res = await call('POST', '/api/login/verify', { token: inbox.get(email) })
  const cookie = res.headers.get('set-cookie')!.split(';')[0]!
  return (method: string, path: string, body?: unknown, headers = {}) => call(method, `/api${path}`, body, { cookie, ...headers })
}
async function withOrg(email = 'ada@acme.example', slug = 'acme') {
  const as = await login(email)
  const org = (await (await as('POST', '/orgs', { name: slug, slug })).json()) as { id: string }
  const add = (name: string) => as('POST', `/orgs/${slug}/monitors`, { name, url: `https://${name}.example` })
  return { as, orgId: org.id, add }
}
function pay(orgId: string, plan: string, id = 'evt_1', secret = 'test') {
  const body = JSON.stringify({ id, orgId, plan })
  return app.request('/webhooks/billing', { method: 'POST', body, headers: { 'x-signature': signBilling(secret, body) } })
}

test('a magic link works once', async () => {
  await login('ada@acme.example')
  const again = await app.request('/api/login/verify', { method: 'POST', body: JSON.stringify({ token: inbox.get('ada@acme.example') }) })
  assert.equal(again.status, 400)
})

test('tenants cannot see or touch each other', async () => {
  const acme = await withOrg()
  const globex = await withOrg('bob@globex.example', 'globex')
  const monitor = (await (await acme.add('api')).json()) as { id: string }
  assert.equal((await globex.as('GET', '/orgs/acme/monitors')).status, 404)
  assert.equal((await globex.as('DELETE', `/orgs/globex/monitors/${monitor.id}`)).status, 404)
  assert.equal((await acme.as('DELETE', `/orgs/acme/monitors/${monitor.id}`)).status, 204)
})

test('the free plan stops at two monitors, even for simultaneous requests; paying lifts it', async () => {
  const { orgId, add } = await withOrg()
  const statuses = (await Promise.all(['a', 'b', 'c'].map(add))).map((r) => r.status).sort()
  assert.deepEqual(statuses, [201, 201, 402])
  assert.equal((await pay(orgId, 'team')).status, 200)
  assert.equal((await add('d')).status, 201)
})

test('billing webhooks: forged ones are refused, repeats are ignored', async () => {
  const { as, orgId } = await withOrg()
  assert.equal((await pay(orgId, 'team', 'evt_1', 'wrong')).status, 400)
  assert.equal((await as('GET', '/orgs/acme/audit')).status, 402)
  await pay(orgId, 'team')
  await pay(orgId, 'team')
  const { items } = (await (await as('GET', '/orgs/acme/audit')).json()) as { items: { action: string }[] }
  assert.deepEqual(items.map((i) => i.action), ['plan.changed', 'org.created'])
})

test('viewers can read but not write', async () => {
  const { orgId } = await withOrg()
  const viewer = await login('vic@acme.example')
  await db.query(`insert into memberships select $1, id, 'viewer' from users where email = 'vic@acme.example'`, [orgId])
  assert.equal((await viewer('GET', '/orgs/acme/monitors')).status, 200)
  assert.equal((await viewer('POST', '/orgs/acme/monitors', { name: 'x', url: 'https://x.example' })).status, 403)
})

test('an outage opens one incident, sends one email, and recovers', async () => {
  const { add } = await withOrg()
  await add('api')
  const sent: string[] = []
  const send = async (to: string, subject: string) => { sent.push(`${to}: ${subject}`) }
  await runChecks(db, async () => false)
  await runChecks(db, async () => false) // still down: no second alert
  while (await runJob(db, send));
  assert.deepEqual(sent, ['ada@acme.example: api is down'])
  assert.match(await (await app.request('/status/acme')).text(), /Some systems are down/)
  await runChecks(db, async () => true)
  while (await runJob(db, send));
  assert.equal(sent.length, 2)
  assert.equal((await db.query('select 1 from incidents where resolved_at is null')).rows.length, 0)
})

test('a failing email provider delays the job instead of losing it', async () => {
  const { add } = await withOrg()
  await add('api')
  await runChecks(db, async () => false)
  await runJob(db, async () => { throw new Error('smtp down') })
  const { rows } = await db.query<{ status: string; attempts: number }>('select status, attempts from jobs')
  assert.deepEqual(rows, [{ status: 'queued', attempts: 1 }])
})

test('the public page escapes customer input and is cacheable', async () => {
  const { as } = await withOrg()
  await as('POST', '/orgs/acme/monitors', { name: '<script>alert(1)</script>', url: 'https://x.example' })
  const res = await app.request('/status/acme')
  assert.match(res.headers.get('cache-control')!, /s-maxage=10/)
  assert.doesNotMatch(await res.text(), /<script>/)
})

test('cross-site writes are refused', async () => {
  const { as } = await withOrg()
  const res = await as('POST', '/orgs/acme/monitors', { name: 'x', url: 'https://x.example' }, { 'sec-fetch-site': 'cross-site' })
  assert.equal(res.status, 403)
})
