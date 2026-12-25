// HTTP layer: pipeline (request id, headers, CSRF, session, permission) and routes.
import type { PGlite } from '@electric-sql/pglite'
import { Hono } from 'hono'
import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import { secureHeaders } from 'hono/secure-headers'
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { audit, one, withTenant } from './db.ts'
import { PLANS, can } from './plans.ts'
import type { Permission, Plan, Role } from './plans.ts'

interface Org { id: string; slug: string; name: string; plan: Plan }
type Env = { Variables: { user: { id: string; email: string }; org: Org; role: Role } }
export interface Deps {
  db: PGlite
  webhookSecret: string
  sendLoginLink: (email: string, token: string) => void
  log?: (line: Record<string, unknown>) => void
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
const newToken = () => randomBytes(32).toString('base64url')
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)

const Email = z.strictObject({ email: z.email().transform((s) => s.toLowerCase()) })
const NewOrg = z.strictObject({ name: z.string().trim().min(1).max(60), slug: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,30})[a-z0-9]$/) })
const NewMonitor = z.strictObject({ name: z.string().trim().min(1).max(60), url: z.url({ protocol: /^https$/ }) })
const BillingEvent = z.object({ id: z.string(), orgId: z.uuid(), plan: z.enum(['free', 'team']) })

export function signBilling(secret: string, body: string) {
  return createHmac('sha256', secret).update(body).digest('hex')
}

export function createApp({ db, webhookSecret, sendLoginLink, log = () => {} }: Deps) {
  const app = new Hono<Env>()
  const problem = (c: Context, status: 400 | 401 | 402 | 403 | 404 | 409 | 422, title: string, extra = {}) =>
    c.json({ title, status, ...extra }, status)

  async function parse<T>(c: Context, schema: z.ZodType<T>) {
    return schema.safeParse(await c.req.json().catch(() => undefined))
  }

  app.use('*', async (c, next) => {
    const requestId = randomUUID()
    const start = performance.now()
    await next()
    c.res.headers.set('x-request-id', requestId)
    log({ requestId, method: c.req.method, path: c.req.path, status: c.res.status, org: c.get('org')?.slug, ms: Math.round(performance.now() - start) })
  })
  app.use('*', secureHeaders({ contentSecurityPolicy: { defaultSrc: ["'self'"], frameAncestors: ["'none'"] } }))
  // CSRF: browsers tell us where a request came from. Refuse cross-site writes to cookie-authenticated routes.
  app.use('/api/*', async (c, next) => {
    const site = c.req.header('sec-fetch-site') ?? 'none'
    if (c.req.method !== 'GET' && !['same-origin', 'none'].includes(site)) return problem(c, 403, 'Cross-site request refused')
    await next()
  })

  // ---- Identity: magic links ----
  app.post('/api/login', async (c) => {
    const input = await parse(c, Email)
    if (!input.success) return problem(c, 422, 'Enter a valid email')
    const token = newToken()
    await db.query(`insert into login_tokens values ($1, $2, now() + interval '15 minutes')`, [sha256(token), input.data.email])
    sendLoginLink(input.data.email, token)
    return c.json({ message: 'If that address is valid, a link is on its way.' }, 202)
  })
  app.post('/api/login/verify', async (c) => {
    const input = await parse(c, z.strictObject({ token: z.string() }))
    if (!input.success) return problem(c, 422, 'Token required')
    // delete ... returning makes the token single-use, even for two simultaneous requests
    const row = await one<{ email: string }>(db, 'delete from login_tokens where token_hash = $1 and expires_at > now() returning email', [sha256(input.data.token)])
    if (!row) return problem(c, 400, 'Link is invalid or expired')
    const user = await one<{ id: string }>(db, 'insert into users (email) values ($1) on conflict (email) do update set email = excluded.email returning id', [row.email])
    const sid = newToken()
    await db.query(`insert into sessions values ($1, $2, now() + interval '7 days')`, [sha256(sid), user!.id])
    setCookie(c, 'sid', sid, { httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAge: 7 * 86_400 })
    return c.json({ email: row.email })
  })

  // ---- Billing webhook: authenticated by signature, not by session ----
  app.post('/webhooks/billing', async (c) => {
    const raw = await c.req.text()
    const got = Buffer.from(c.req.header('x-signature') ?? '')
    const expected = Buffer.from(signBilling(webhookSecret, raw))
    if (got.length !== expected.length || !timingSafeEqual(got, expected)) return problem(c, 400, 'Bad signature')
    const event = BillingEvent.parse(JSON.parse(raw))
    await db.transaction(async (tx) => {
      const isNew = await one(tx, 'insert into processed_events (id) values ($1) on conflict do nothing returning id', [event.id])
      if (!isNew) return
      await tx.query('update organizations set plan = $2 where id = $1', [event.orgId, event.plan])
      await audit(tx, event.orgId, 'billing', 'plan.changed', event.plan)
    })
    return c.json({ received: true })
  })

  // ---- Public status page: no session, cached at the edge ----
  app.get('/status/:slug', async (c) => {
    const org = await one<Org>(db, 'select * from organizations where slug = $1', [c.req.param('slug')])
    if (!org) return c.text('Not found', 404)
    const { rows } = await withTenant(db, org.id, (tx) => tx.query<{ name: string; status: string }>('select name, status from monitors order by created_at'))
    const allUp = rows.every((m) => m.status === 'up')
    c.header('cache-control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=60')
    return c.html(`<!doctype html><html lang="en"><meta charset="utf-8"><title>${escapeHtml(org.name)} status</title>
<link rel="stylesheet" href="/app.css"><main><h1>${escapeHtml(org.name)}</h1>
<p class="banner ${allUp ? 'up' : 'down'}">${allUp ? 'All systems operational' : 'Some systems are down'}</p>
<ul>${rows.map((m) => `<li>${escapeHtml(m.name)} <span class="${m.status}">${m.status}</span></li>`).join('')}</ul></main></html>`)
  })

  // ---- Everything below needs a session ----
  app.use('/api/*', async (c, next) => {
    const user = await one<{ id: string; email: string }>(
      db, 'select u.id, u.email from sessions s join users u on u.id = s.user_id where s.id_hash = $1 and s.expires_at > now()', [sha256(getCookie(c, 'sid') ?? '')])
    if (!user) return problem(c, 401, 'Sign in first')
    c.set('user', user)
    await next()
  })
  app.post('/api/logout', async (c) => {
    await db.query('delete from sessions where id_hash = $1', [sha256(getCookie(c, 'sid') ?? '')])
    deleteCookie(c, 'sid', { path: '/', secure: true })
    return c.body(null, 204)
  })
  app.get('/api/me', async (c) => {
    const { rows } = await db.query('select o.slug, o.name, m.role from memberships m join organizations o on o.id = m.org_id where m.user_id = $1 order by o.name', [c.get('user').id])
    return c.json({ email: c.get('user').email, orgs: rows })
  })
  app.post('/api/orgs', async (c) => {
    const input = await parse(c, NewOrg)
    if (!input.success) return problem(c, 422, 'Invalid organization', { errors: z.flattenError(input.error).fieldErrors })
    const org = await db.transaction(async (tx) => {
      const created = await one<Org>(tx, 'insert into organizations (slug, name) values ($1, $2) on conflict (slug) do nothing returning *', [input.data.slug, input.data.name])
      if (!created) return undefined
      await tx.query(`insert into memberships values ($1, $2, 'owner')`, [created.id, c.get('user').id])
      await audit(tx, created.id, c.get('user').email, 'org.created', created.slug)
      return created
    })
    return org ? c.json(org, 201) : problem(c, 409, 'That URL is taken')
  })

  /** Resolves the org from the URL AND the membership of the signed-in user, then checks the permission. */
  const allow = (permission: Permission) => createMiddleware<Env>(async (c, next) => {
    const row = await one<Org & { role: Role }>(
      db, 'select o.*, m.role from organizations o join memberships m on m.org_id = o.id where o.slug = $1 and m.user_id = $2', [c.req.param('org'), c.get('user').id])
    if (!row) return problem(c, 404, 'Not found')
    if (!can(row.role, permission)) return problem(c, 403, 'Your role does not allow this')
    c.set('org', row)
    c.set('role', row.role)
    await next()
  })

  app.get('/api/orgs/:org/monitors', allow('monitor:read'), async (c) => {
    const { id, plan } = c.get('org')
    const { rows } = await withTenant(db, id, (tx) => tx.query('select id, name, url, status from monitors order by created_at'))
    return c.json({ items: rows, plan, limit: PLANS[plan].monitors, canWrite: can(c.get('role'), 'monitor:write') })
  })
  app.post('/api/orgs/:org/monitors', allow('monitor:write'), async (c) => {
    const input = await parse(c, NewMonitor)
    if (!input.success) return problem(c, 422, 'Invalid monitor', { errors: z.flattenError(input.error).fieldErrors })
    const org = c.get('org')
    const limit = PLANS[org.plan].monitors
    const monitor = await withTenant(db, org.id, async (tx) => {
      // The lock makes "count, then insert" safe when two requests arrive together.
      await tx.query('select pg_advisory_xact_lock(hashtext($1))', [`monitors:${org.id}`])
      const used = await one<{ n: number }>(tx, 'select count(*)::int as n from monitors')
      if (used!.n >= limit) return undefined
      const m = await one<{ id: string }>(tx, 'insert into monitors (org_id, name, url) values ($1, $2, $3) returning id, name, url, status', [org.id, input.data.name, input.data.url])
      await audit(tx, org.id, c.get('user').email, 'monitor.created', m!.id)
      return m
    })
    return monitor ? c.json(monitor, 201) : problem(c, 402, 'Plan limit reached', { entitlement: 'monitors', limit })
  })
  app.delete('/api/orgs/:org/monitors/:id', allow('monitor:write'), async (c) => {
    const id = c.req.param('id')
    if (!z.uuid().safeParse(id).success) return problem(c, 404, 'Not found')
    const org = c.get('org')
    const deleted = await withTenant(db, org.id, async (tx) => {
      const row = await one(tx, 'delete from monitors where id = $1 returning id', [id])
      if (row) await audit(tx, org.id, c.get('user').email, 'monitor.deleted', id)
      return row
    })
    return deleted ? c.body(null, 204) : problem(c, 404, 'Not found')
  })
  app.get('/api/orgs/:org/audit', allow('audit:read'), async (c) => {
    const org = c.get('org')
    if (!PLANS[org.plan].auditLog) return problem(c, 402, 'The audit log is part of the Team plan', { entitlement: 'auditLog' })
    const { rows } = await withTenant(db, org.id, (tx) => tx.query('select actor, action, target, at from audit_log order by id desc limit 50'))
    return c.json({ items: rows })
  })

  app.onError((err, c) => {
    log({ level: 'error', path: c.req.path, error: err.message, stack: err.stack })
    return c.json({ title: 'Internal error', status: 500 }, 500)
  })
  return { app, allow }
}
