// Append-only, hash-chained audit log. Each entry commits to the one before it, so editing or
// deleting history breaks the chain from that point on.
import { PGlite } from '@electric-sql/pglite'
import type { Transaction } from '@electric-sql/pglite'
import { createHash } from 'node:crypto'

export interface AuditInput {
  orgId: string
  actor: { type: 'user' | 'api_key' | 'system' | 'support'; id: string }
  action: string // 'member.role_changed'
  target: { type: string; id: string }
  changes?: Record<string, { from: unknown; to: unknown }>
  ip?: string
}
interface Row { seq: number; org_id: string; entry: string; prev_hash: string; hash: string }
const GENESIS = '0'.repeat(64)
const hashOf = (prev: string, entry: string) => createHash('sha256').update(prev).update(entry).digest('hex')

export async function createDb() {
  const db = new PGlite()
  await db.exec(/* sql */ `
    create table users (id text primary key, email text, name text);
    create table audit_log (
      org_id text not null, seq bigint not null,
      entry text not null,             -- canonical JSON, exactly as hashed
      prev_hash text not null, hash text not null,
      primary key (org_id, seq)
    );
    create function forbid_change() returns trigger language plpgsql as
      $$ begin raise exception 'audit_log is append-only'; end $$;
    create trigger audit_append_only before update or delete on audit_log
      for each row execute function forbid_change();
    create trigger audit_no_truncate before truncate on audit_log
      for each statement execute function forbid_change();`)
  return db
}

/** Call it inside the SAME transaction as the change it describes: no change without a record. */
export async function audit(tx: Transaction, input: AuditInput, at = new Date()) {
  // Serialize writers per organization so two entries cannot claim the same predecessor.
  await tx.query('select pg_advisory_xact_lock(hashtext($1))', [input.orgId])
  const { rows } = await tx.query<Row>('select seq, hash from audit_log where org_id = $1 order by seq desc limit 1', [input.orgId])
  const prev = rows[0]?.hash ?? GENESIS
  const seq = Number(rows[0]?.seq ?? 0) + 1
  const entry = JSON.stringify({ seq, at: at.toISOString(), ...input })
  await tx.query('insert into audit_log (org_id, seq, entry, prev_hash, hash) values ($1, $2, $3, $4, $5)',
    [input.orgId, seq, entry, prev, hashOf(prev, entry)])
}

/**
 * Walks the chain. Pass the last hash you stored somewhere else (another account, a write-once bucket)
 * to also detect entries cut off the end, or a chain that was rewritten from scratch.
 */
export async function verifyChain(db: PGlite, orgId: string, anchor?: { seq: number; hash: string }) {
  const { rows } = await db.query<Row>('select * from audit_log where org_id = $1 order by seq', [orgId])
  let prev = GENESIS
  for (const [i, r] of rows.entries()) {
    if (Number(r.seq) !== i + 1 || r.prev_hash !== prev || r.hash !== hashOf(prev, r.entry)) return { ok: false, brokenAt: i + 1 }
    prev = r.hash
  }
  if (anchor && rows[anchor.seq - 1]?.hash !== anchor.hash) return { ok: false, brokenAt: anchor.seq }
  return { ok: true, entries: rows.length, head: { seq: rows.length, hash: prev } }
}

export async function list(db: PGlite, orgId: string) {
  const { rows } = await db.query<Row>('select entry from audit_log where org_id = $1 order by seq desc limit 100', [orgId])
  return rows.map((r) => JSON.parse(r.entry) as AuditInput & { seq: number; at: string })
}

/**
 * GDPR erasure without breaking the chain: entries hold only an opaque user id,
 * and the personal data lives in one row that can be blanked.
 */
export async function eraseUser(db: PGlite, orgId: string, userId: string) {
  await db.transaction(async (tx) => {
    await tx.query('update users set email = null, name = null where id = $1', [userId])
    await audit(tx, { orgId, actor: { type: 'system', id: 'privacy' }, action: 'user.erased', target: { type: 'user', id: userId } })
  })
}
