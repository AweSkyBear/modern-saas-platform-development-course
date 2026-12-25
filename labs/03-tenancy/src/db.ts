import { PGlite } from '@electric-sql/pglite'
import type { Transaction } from '@electric-sql/pglite'
import { schema } from './schema.ts'

export async function createDb() {
  const db = new PGlite()
  await db.exec(schema)
  return db
}

/**
 * The only door application code uses to reach tenant data.
 * Both settings are transaction-local, so nothing leaks to the next user of a pooled connection.
 */
export function withTenant<T>(db: PGlite, orgId: string, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec('set local role app_user')
    await tx.query(`select set_config('app.org_id', $1, true)`, [orgId])
    return fn(tx)
  })
}

export async function createOrg(db: PGlite, slug: string) {
  const { rows } = await db.query<{ id: string }>(
    'insert into organizations (slug, name) values ($1, $1) returning id', [slug])
  return rows[0]!.id
}

/** Every table with an org_id must have forced RLS. Run this in CI to catch the table someone forgets. */
export async function unprotectedTables(db: PGlite): Promise<string[]> {
  const { rows } = await db.query<{ name: string }>(`
    select c.relname as name
    from pg_class c
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped
    where c.relkind in ('r', 'p') and c.relnamespace = 'public'::regnamespace
      and not (c.relrowsecurity and c.relforcerowsecurity)
    order by 1`)
  return rows.map((r) => r.name)
}
