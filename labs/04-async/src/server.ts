import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { createDb, enqueue, runOne } from './queue.ts'

const db = await createDb()
const app = new Hono()

app.post('/reports', async (c) => {
  const id = await enqueue(db, 'acme', 'report.generate', { month: '2026-01' })
  return c.json({ id, statusUrl: `/jobs/${id}` }, 202) // accepted, not finished
})
app.get('/jobs/:id', async (c) => {
  const { rows } = await db.query('select id, kind, status, attempts, last_error from jobs where id = $1', [Number(c.req.param('id')) || 0])
  return rows[0] ? c.json(rows[0]) : c.json({ error: 'Not found' }, 404)
})

// One worker loop. In production this is a separate process, scaled on its own.
const handlers = {
  'report.generate': async () => {
    await new Promise((r) => setTimeout(r, 1500))
    if (Math.random() < 0.4) throw new Error('PDF service unavailable')
  },
}
async function work() {
  const result = await runOne(db, handlers)
  if (result) console.log('job', result)
  setTimeout(work, result ? 0 : 500)
}
void work()

const port = Number(process.env.PORT ?? 3000)
serve({ fetch: app.fetch, port }, () => console.log(`POST http://localhost:${port}/reports, then poll its statusUrl`))
