import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from '../src/app.ts'
import { canAssign } from '../src/policy.ts'

async function setup() {
  let t = 0
  const inbox: Record<string, string> = {}
  const app = createApp({ now: () => t, sendEmail: (to, token) => { inbox[to] = token } })
  async function login(email: string) {
    const send = (path: string, method: string, cookie: string, body?: unknown) =>
      app.request(path, { method, headers: { cookie, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    const res = await send('/demo-login', 'POST', '', { email })
    const cookie = res.headers.get('set-cookie')!.split(';')[0]!
    const { user } = (await res.json()) as { user: { id: string } }
    return { id: user.id, cookie, req: (method: string, path: string, body?: unknown) => send(path, method, cookie, body) }
  }
  const owner = await login('owner@acme.example')
  const org = ((await (await owner.req('POST', '/orgs', { name: 'Acme' })).json()) as { id: string }).id
  async function join(email: string, role: string) {
    await owner.req('POST', `/orgs/${org}/invitations`, { email, role })
    const user = await login(email)
    assert.equal((await user.req('POST', '/invitations/accept', { token: inbox[email] })).status, 200)
    return user
  }
  return { app, inbox, login, owner, org, join, advance: (ms: number) => (t += ms) }
}

test('invite, accept, and see the right permissions', async () => {
  const { join, org } = await setup()
  const viewer = await join('viewer@acme.example', 'viewer')
  assert.deepEqual(await (await viewer.req('GET', `/orgs/${org}/me`)).json(), { role: 'viewer', permissions: ['monitor:read', 'member:read'] })
})

test('strangers get 404, members without permission get 403', async () => {
  const { login, join, org } = await setup()
  const stranger = await login('x@other.example')
  assert.equal((await stranger.req('GET', `/orgs/${org}/members`)).status, 404)
  const viewer = await join('viewer@acme.example', 'viewer')
  assert.equal((await viewer.req('POST', `/orgs/${org}/invitations`, { email: 'a@b.example', role: 'viewer' })).status, 403)
})

test('an invitation works once, for the invited email, before it expires', async () => {
  const { owner, org, inbox, login, join, advance } = await setup()
  await join('a@acme.example', 'member')
  const thief = await login('thief@evil.example')
  assert.equal((await thief.req('POST', '/invitations/accept', { token: inbox['a@acme.example'] })).status, 400)
  await owner.req('POST', `/orgs/${org}/invitations`, { email: 'late@acme.example', role: 'member' })
  assert.equal((await thief.req('POST', '/invitations/accept', { token: inbox['late@acme.example'] })).status, 400)
  advance(8 * 86_400_000)
  const late = await login('late@acme.example')
  assert.equal((await late.req('POST', '/invitations/accept', { token: inbox['late@acme.example'] })).status, 400)
})

test('admins cannot create or demote owners', async () => {
  const { join, org, owner } = await setup()
  const admin = await join('admin@acme.example', 'admin')
  assert.equal((await admin.req('POST', `/orgs/${org}/invitations`, { email: 'b@acme.example', role: 'owner' })).status, 403)
  assert.equal((await admin.req('PATCH', `/orgs/${org}/members/${owner.id}`, { role: 'viewer' })).status, 403)
  assert.equal((await admin.req('PATCH', `/orgs/${org}/members/${admin.id}`, { role: 'owner' })).status, 403)
  assert.equal(canAssign('owner', 'owner'), true)
})

test('the last owner cannot leave or be demoted', async () => {
  const { owner, org } = await setup()
  assert.equal((await owner.req('DELETE', `/orgs/${org}/members/${owner.id}`)).status, 409)
  assert.equal((await owner.req('PATCH', `/orgs/${org}/members/${owner.id}`, { role: 'admin' })).status, 409)
})

test('removing a member takes effect on their very next request', async () => {
  const { owner, org, join } = await setup()
  const member = await join('m@acme.example', 'member')
  assert.equal((await owner.req('DELETE', `/orgs/${org}/members/${member.id}`)).status, 204)
  assert.equal((await member.req('GET', `/orgs/${org}/me`)).status, 404)
})

test('logout kills the session on the server', async () => {
  const { owner, org } = await setup()
  await owner.req('POST', '/logout')
  assert.equal((await owner.req('GET', `/orgs/${org}/me`)).status, 401)
})
