// A job queue in one Postgres table. The same ideas exist in BullMQ, SQS and friends.
import { PGlite } from '@electric-sql/pglite'
import type { Transaction } from '@electric-sql/pglite'

export interface Job { id: number; org_id: string; kind: string; payload: unknown; attempts: number }
export type Handler = (job: Job) => Promise<void>
type Sql = Pick<PGlite | Transaction, 'query'>

export async function createDb() {
  const db = new PGlite()
  await db.exec(/* sql */ `
    create table jobs (
      id           bigint generated always as identity primary key,
      org_id       text not null,
      kind         text not null,
      payload      jsonb not null default '{}',
      status       text not null default 'queued' check (status in ('queued','running','done','dead')),
      attempts     int  not null default 0,
      max_attempts int  not null default 5,
      run_at       timestamptz not null default now(),
      locked_until timestamptz,
      last_error   text,
      dedupe_key   text unique
    );
    create index jobs_ready on jobs (run_at) where status in ('queued','running');`)
  return db
}

/** Pass a transaction to enqueue atomically with your business write: both commit, or neither does. */
export async function enqueue(
  sql: Sql, orgId: string, kind: string, payload: unknown, opts: { dedupeKey?: string; maxAttempts?: number } = {},
) {
  const { rows } = await sql.query<{ id: number }>(
    `insert into jobs (org_id, kind, payload, dedupe_key, max_attempts) values ($1, $2, $3, $4, $5)
     on conflict (dedupe_key) do nothing returning id`,
    [orgId, kind, JSON.stringify(payload), opts.dedupeKey ?? null, opts.maxAttempts ?? 5])
  return rows[0]?.id // undefined = already enqueued
}

/** Claim one job. SKIP LOCKED lets many workers poll the table without blocking each other. */
export async function claim(sql: Sql, now = new Date(), leaseMs = 30_000): Promise<Job | undefined> {
  const { rows } = await sql.query<Job>(
    `update jobs set status = 'running', attempts = attempts + 1, locked_until = $2
     where id = (
       select id from jobs
       where (status = 'queued' and run_at <= $1)
          or (status = 'running' and locked_until < $1)   -- its worker died: take over
       order by run_at, id
       limit 1 for update skip locked)
     returning id, org_id, kind, payload, attempts`,
    [now, new Date(now.getTime() + leaseMs)])
  return rows[0]
}

/** Exponential backoff with full jitter: 1s, 2s, 4s ... capped, multiplied by a random factor. */
export const backoffMs = (attempt: number, random = Math.random) =>
  Math.round(Math.min(60_000, 1000 * 2 ** (attempt - 1)) * random())

export async function runOne(db: PGlite, handlers: Record<string, Handler>, now = new Date()) {
  const job = await claim(db, now)
  if (!job) return undefined
  try {
    const handler = handlers[job.kind]
    if (!handler) throw new Error(`No handler for ${job.kind}`)
    await handler(job)
    await db.query(`update jobs set status = 'done', locked_until = null where id = $1`, [job.id])
    return 'done'
  } catch (err) {
    const { rows } = await db.query<{ status: string }>(
      `update jobs set status = case when attempts >= max_attempts then 'dead' else 'queued' end,
              run_at = $2, last_error = $3, locked_until = null
       where id = $1 returning status`,
      [job.id, new Date(now.getTime() + backoffMs(job.attempts)), String(err)])
    return rows[0]!.status === 'dead' ? 'dead' : 'retry'
  }
}
