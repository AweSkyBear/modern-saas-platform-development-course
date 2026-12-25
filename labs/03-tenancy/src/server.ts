import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { createDb, createOrg, withTenant } from './db.ts'

const db = await createDb()
const orgs: Record<string, string> = { acme: await createOrg(db, 'acme'), globex: await createOrg(db, 'globex') }
for (const [slug, id] of Object.entries(orgs)) {
  await withTenant(db, id, (tx) =>
    tx.query('insert into monitors (org_id, name, url) values ($1, $2, $3)', [id, `${slug} homepage`, `https://${slug}.example`]))
}

const app = new Hono()
// Demo only: the tenant comes from the URL. In a real app it comes from the session (module 05).
app.get('/:org/monitors', async (c) => {
  const orgId = orgs[c.req.param('org')]
  if (!orgId) return c.json({ error: 'Not found' }, 404)
  // Look: there is no WHERE clause. The policy adds it.
  const { rows } = await withTenant(db, orgId, (tx) => tx.query('select name, url from monitors'))
  return c.json(rows)
})

const port = Number(process.env.PORT ?? 3000)
serve({ fetch: app.fetch, port }, () => console.log(`Compare http://localhost:${port}/acme/monitors and /globex/monitors`))
