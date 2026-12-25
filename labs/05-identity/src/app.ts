import { Hono } from 'hono'
import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { PERMISSIONS, ROLES, can, canAssign } from './policy.ts'
import type { Permission, Role } from './policy.ts'

interface User { id: string; email: string }
interface Membership { orgId: string; userId: string; role: Role }
interface Invitation { id: string; orgId: string; email: string; role: Role; tokenHash: string; expiresAt: number; acceptedAt?: number }
type Env = { Variables: { user: User; membership: Membership } }

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
const newToken = () => randomBytes(32).toString('base64url')
const email = z.email().transform((s) => s.toLowerCase())
const InviteBody = z.strictObject({ email, role: z.enum(ROLES) })
const RoleBody = z.strictObject({ role: z.enum(ROLES) })

export interface Options {
  now?: () => number
  /** Stands in for your email provider. */
  sendEmail?: (to: string, token: string) => void
}

export function createApp({ now = Date.now, sendEmail = () => {} }: Options = {}) {
  const users = new Map<string, User>()
  const sessions = new Map<string, { userId: string; expiresAt: number }>() // key: hash of the cookie value
  const orgs = new Map<string, { id: string; name: string }>()
  const memberships: Membership[] = []
  const invitations: Invitation[] = []
  const app = new Hono<Env>()

  const findMember = (orgId: string, userId: string) => memberships.find((m) => m.orgId === orgId && m.userId === userId)
  const isLastOwner = (m: Membership) =>
    m.role === 'owner' && memberships.filter((x) => x.orgId === m.orgId && x.role === 'owner').length === 1

  async function body<T>(c: Context, schema: z.ZodType<T>): Promise<T | undefined> {
    return schema.safeParse(await c.req.json().catch(() => undefined)).data
  }

  // DEMO ONLY: signs in anyone by email, with no proof. Your auth provider replaces this route.
  app.post('/demo-login', async (c) => {
    const input = await body(c, z.strictObject({ email }))
    if (!input) return c.json({ error: 'Invalid request' }, 400)
    const user = [...users.values()].find((u) => u.email === input.email) ?? { id: randomUUID(), email: input.email }
    users.set(user.id, user)
    const sid = newToken()
    sessions.set(sha256(sid), { userId: user.id, expiresAt: now() + 8 * 3600_000 })
    setCookie(c, 'sid', sid, { httpOnly: true, secure: true, sameSite: 'Lax', path: '/' })
    return c.json({ user })
  })

  const requireUser = createMiddleware<Env>(async (c, next) => {
    const session = sessions.get(sha256(getCookie(c, 'sid') ?? ''))
    const user = session && session.expiresAt > now() ? users.get(session.userId) : undefined
    if (!user) return c.json({ error: 'Unauthenticated' }, 401)
    c.set('user', user)
    await next()
  })
  /** Not a member? 404: do not reveal that the organization exists. Member without permission? 403. */
  const requirePermission = (permission: Permission) =>
    createMiddleware<Env>(async (c, next) => {
      const membership = findMember(c.req.param('org') ?? '', c.get('user').id)
      if (!membership) return c.json({ error: 'Not found' }, 404)
      if (!can(membership.role, permission)) return c.json({ error: 'Forbidden', permission }, 403)
      c.set('membership', membership)
      await next()
    })

  app.use('/orgs/*', requireUser)
  app.use('/orgs', requireUser)
  app.use('/invitations/*', requireUser)

  app.post('/logout', (c) => {
    sessions.delete(sha256(getCookie(c, 'sid') ?? '')) // really gone, unlike a JWT
    deleteCookie(c, 'sid', { path: '/', secure: true })
    return c.body(null, 204)
  })

  app.post('/orgs', async (c) => {
    const input = await body(c, z.strictObject({ name: z.string().trim().min(1).max(80) }))
    if (!input) return c.json({ error: 'Invalid request' }, 400)
    const org = { id: randomUUID(), name: input.name }
    orgs.set(org.id, org)
    memberships.push({ orgId: org.id, userId: c.get('user').id, role: 'owner' })
    return c.json(org, 201)
  })

  // The frontend uses this to decide what to SHOW. The server still decides what is ALLOWED.
  app.get('/orgs/:org/me', requirePermission('monitor:read'), (c) => {
    const { role } = c.get('membership')
    return c.json({ role, permissions: PERMISSIONS[role] })
  })

  app.get('/orgs/:org/members', requirePermission('member:read'), (c) =>
    c.json(memberships.filter((m) => m.orgId === c.req.param('org')).map((m) => ({ userId: m.userId, email: users.get(m.userId)!.email, role: m.role }))))

  app.post('/orgs/:org/invitations', requirePermission('member:invite'), async (c) => {
    const input = await body(c, InviteBody)
    if (!input) return c.json({ error: 'Invalid request' }, 400)
    if (!canAssign(c.get('membership').role, input.role)) return c.json({ error: 'Cannot grant this role' }, 403)
    const token = newToken()
    const invitation: Invitation = {
      id: randomUUID(), orgId: c.req.param('org'), ...input, tokenHash: sha256(token), expiresAt: now() + 7 * 86_400_000,
    }
    invitations.push(invitation)
    sendEmail(input.email, token) // the raw token exists only in the email
    return c.json({ id: invitation.id, email: input.email, role: input.role }, 201)
  })

  app.post('/invitations/accept', async (c) => {
    const input = await body(c, z.strictObject({ token: z.string() }))
    const invitation = invitations.find((i) => i.tokenHash === sha256(input?.token ?? ''))
    const user = c.get('user')
    const valid = invitation && !invitation.acceptedAt && invitation.expiresAt > now() && invitation.email === user.email
    if (!valid) return c.json({ error: 'Invitation is invalid or expired' }, 400) // one message for every reason
    invitation.acceptedAt = now()
    if (!findMember(invitation.orgId, user.id)) memberships.push({ orgId: invitation.orgId, userId: user.id, role: invitation.role })
    return c.json({ orgId: invitation.orgId })
  })

  app.patch('/orgs/:org/members/:userId', requirePermission('member:manage'), async (c) => {
    const input = await body(c, RoleBody)
    if (!input) return c.json({ error: 'Invalid request' }, 400)
    const target = findMember(c.req.param('org'), c.req.param('userId'))
    if (!target) return c.json({ error: 'Not found' }, 404)
    const actor = c.get('membership').role
    if (!canAssign(actor, target.role) || !canAssign(actor, input.role)) return c.json({ error: 'Forbidden' }, 403)
    if (isLastOwner(target) && input.role !== 'owner') return c.json({ error: 'An organization needs an owner' }, 409)
    target.role = input.role
    return c.json({ role: target.role })
  })

  app.delete('/orgs/:org/members/:userId', requirePermission('member:manage'), (c) => {
    const target = findMember(c.req.param('org'), c.req.param('userId'))
    if (!target) return c.json({ error: 'Not found' }, 404)
    if (!canAssign(c.get('membership').role, target.role)) return c.json({ error: 'Forbidden' }, 403)
    if (isLastOwner(target)) return c.json({ error: 'An organization needs an owner' }, 409)
    memberships.splice(memberships.indexOf(target), 1)
    return c.body(null, 204)
  })

  return app
}
