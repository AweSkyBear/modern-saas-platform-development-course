import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { createDb, createOrg, unprotectedTables, withTenant } from '../src/db.ts'

let db: PGlite
let acme: string
let globex: string
let globexMonitor: string

before(async () => {
  db = await createDb()
  acme = await createOrg(db, 'acme')
  globex = await createOrg(db, 'globex')
  const add = (org: string, name: string) =>
    withTenant(db, org, async (tx) =>
      (await tx.query<{ id: string }>('insert into monitors (org_id, name, url) values ($1, $2, $3) returning id', [org, name, 'https://x.example'])).rows[0]!.id)
  await add(acme, 'acme-1')
  globexMonitor = await add(globex, 'globex-1')
})

test('a query with no WHERE clause returns only my rows', async () => {
  const { rows } = await withTenant(db, acme, (tx) => tx.query<{ name: string }>('select name from monitors'))
  assert.deepEqual(rows, [{ name: 'acme-1' }])
})

test('guessing an id from another tenant finds nothing', async () => {
  const { rows } = await withTenant(db, acme, (tx) => tx.query('select * from monitors where id = $1', [globexMonitor]))
  assert.equal(rows.length, 0)
})

test('update and delete cannot reach other tenants', async () => {
  const res = await withTenant(db, acme, (tx) => tx.query('delete from monitors where id = $1', [globexMonitor]))
  assert.equal(res.affectedRows, 0)
})

test('writing a row for another tenant is rejected', async () => {
  await assert.rejects(
    withTenant(db, acme, (tx) => tx.query(`insert into monitors (org_id, name, url) values ($1, 'x', 'https://x.example')`, [globex])),
    /row-level security/)
})

test('an incident cannot reference a monitor of another tenant', async () => {
  await assert.rejects(
    withTenant(db, acme, (tx) => tx.query(`insert into incidents (org_id, monitor_id, title) values ($1, $2, 'x')`, [acme, globexMonitor])),
    /foreign key/)
})

test('forgetting the tenant fails closed: no rows', async () => {
  const rows = await db.transaction(async (tx) => {
    await tx.exec('set local role app_user')
    return (await tx.query('select * from monitors')).rows
  })
  assert.equal(rows.length, 0)
})

test('the tenant setting does not leak into the next transaction', async () => {
  await withTenant(db, acme, (tx) => tx.query('select 1'))
  const { rows } = await db.query<{ org: string | null }>('select current_org() as org')
  assert.equal(rows[0]!.org, null)
})

test('every table with org_id has forced RLS', async () => {
  assert.deepEqual(await unprotectedTables(db), [])
  await db.exec('create table forgotten (id int, org_id uuid)')
  assert.deepEqual(await unprotectedTables(db), ['forgotten'])
  await db.exec('drop table forgotten')
})
