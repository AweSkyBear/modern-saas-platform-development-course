// Everything that happens without a user waiting: uptime checks and notifications.
import type { PGlite } from '@electric-sql/pglite'
import { enqueue, one } from './db.ts'

export type Probe = (url: string) => Promise<boolean>
export type SendEmail = (to: string, subject: string) => Promise<void>

/** Check every monitor. A status change, its incident and its notification job commit together. */
export async function runChecks(db: PGlite, probe: Probe) {
  const { rows } = await db.query<{ id: string; url: string }>('select id, url from monitors')
  await Promise.all(rows.map(async ({ id, url }) => {
    const status = (await probe(url).catch(() => false)) ? 'up' : 'down' // slow I/O stays outside the transaction
    await db.transaction(async (tx) => {
      const m = await one<{ org_id: string; name: string }>(
        tx, 'update monitors set status = $2 where id = $1 and status <> $2 returning org_id, name', [id, status])
      if (!m) return // nothing changed, or deleted meanwhile
      const incident = status === 'down'
        ? await one<{ id: string }>(tx, 'insert into incidents (org_id, monitor_id) values ($1, $2) returning id', [m.org_id, id])
        : await one<{ id: string }>(tx, 'update incidents set resolved_at = now() where monitor_id = $1 and resolved_at is null returning id', [id])
      await enqueue(tx, 'notify', { orgId: m.org_id, subject: `${m.name} is ${status}` }, `notify:${incident?.id}:${status}`)
    })
  }))
}

/** Runs one due job. Returns false when there is nothing to do. */
export async function runJob(db: PGlite, sendEmail: SendEmail, now = new Date()): Promise<boolean> {
  return db.transaction(async (tx) => {
    const job = await one<{ id: number; attempts: number; payload: { orgId: string; subject: string } }>(
      tx, `select id, attempts, payload from jobs where status = 'queued' and run_at <= $1 order by run_at limit 1 for update skip locked`, [now])
    if (!job) return false
    try {
      const { rows } = await tx.query<{ email: string }>(
        `select u.email from memberships m join users u on u.id = m.user_id where m.org_id = $1 and m.role <> 'viewer' order by u.email`, [job.payload.orgId])
      for (const { email } of rows) await sendEmail(email, job.payload.subject)
      await tx.query(`update jobs set status = 'done', attempts = attempts + 1 where id = $1`, [job.id])
    } catch (err) {
      await tx.query(`update jobs set attempts = attempts + 1, last_error = $2, run_at = $3,
          status = case when attempts + 1 >= 5 then 'dead' else 'queued' end where id = $1`,
        [job.id, String(err), new Date(now.getTime() + 1000 * 2 ** job.attempts)])
    }
    return true
  })
}
