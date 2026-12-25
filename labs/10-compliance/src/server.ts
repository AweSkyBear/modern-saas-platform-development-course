import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { audit, createDb, list, verifyChain } from './audit.ts'

const db = await createDb()
const app = new Hono()
const roles = new Map<string, string>() // stands in for the memberships table
app.post('/:org/members/:id/role/:role', async (c) => {
  const { org, id, role } = c.req.param()
  const from = roles.get(`${org}/${id}`) ?? 'member'
  await db.transaction((tx) => audit(tx, {
    orgId: org, actor: { type: 'user', id: 'usr_demo' }, action: 'member.role_changed',
    target: { type: 'user', id }, changes: { role: { from, to: role } },
  }))
  roles.set(`${org}/${id}`, role)
  return c.json({ ok: true })
})
app.get('/:org/audit', async (c) => c.json(await list(db, c.req.param('org'))))
app.get('/:org/audit/verify', async (c) => c.json(await verifyChain(db, c.req.param('org'))))

const port = Number(process.env.PORT ?? 3000)
serve({ fetch: app.fetch, port }, () => console.log(`Audit lab on http://localhost:${port}/acme/audit`))
