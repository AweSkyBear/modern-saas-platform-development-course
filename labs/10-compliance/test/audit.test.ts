import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import type { PGlite } from '@electric-sql/pglite'
import { audit, createDb, eraseUser, list, verifyChain } from '../src/audit.ts'

let db: PGlite
beforeEach(async () => { db = await createDb() })
const record = (action: string, orgId = 'acme') =>
  db.transaction((tx) => audit(tx, { orgId, actor: { type: 'user', id: 'usr_1' }, action, target: { type: 'monitor', id: 'mon_1' } }))
/** What an attacker with superuser access could do. */
const tamper = (sql: string) => db.exec(`alter table audit_log disable trigger all; ${sql}; alter table audit_log enable trigger all;`)

test('entries are listed newest first, per organization', async () => {
  await record('monitor.created')
  await record('monitor.deleted')
  await record('monitor.created', 'globex')
  assert.deepEqual((await list(db, 'acme')).map((e) => e.action), ['monitor.deleted', 'monitor.created'])
})

test('the application cannot rewrite history', async () => {
  await record('a')
  await assert.rejects(db.exec(`update audit_log set entry = '{}'`), /append-only/)
  await assert.rejects(db.exec('delete from audit_log'), /append-only/)
  await assert.rejects(db.exec('truncate audit_log'), /append-only/)
})

test('tampering by a superuser is detected, at the right entry', async () => {
  for (const a of ['a', 'b', 'c']) await record(a)
  assert.equal((await verifyChain(db, 'acme')).ok, true)
  await tamper(`update audit_log set entry = replace(entry, '"b"', '"x"') where seq = 2`)
  assert.deepEqual(await verifyChain(db, 'acme'), { ok: false, brokenAt: 2 })
})

test('cutting off the end needs an external anchor to detect', async () => {
  for (const a of ['a', 'b', 'c']) await record(a)
  const { head } = await verifyChain(db, 'acme')
  await tamper('delete from audit_log where seq = 3')
  assert.equal((await verifyChain(db, 'acme')).ok, true) // the chain alone cannot see it
  assert.equal((await verifyChain(db, 'acme', head)).ok, false)
})

test('a rolled back change leaves no audit entry', async () => {
  await assert.rejects(db.transaction(async (tx) => {
    await audit(tx, { orgId: 'acme', actor: { type: 'user', id: 'u' }, action: 'a', target: { type: 't', id: '1' } })
    throw new Error('rollback')
  }))
  assert.equal((await list(db, 'acme')).length, 0)
})

test('erasing a person keeps the chain valid', async () => {
  await db.query(`insert into users values ('usr_1', 'ada@acme.example', 'Ada')`)
  await record('monitor.created')
  await eraseUser(db, 'acme', 'usr_1')
  assert.deepEqual((await db.query('select email, name from users')).rows, [{ email: null, name: null }])
  assert.equal((await verifyChain(db, 'acme')).ok, true)
  assert.doesNotMatch(JSON.stringify(await list(db, 'acme')), /ada/i)
})
