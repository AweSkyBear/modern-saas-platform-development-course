import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkMigration } from '../src/check-migrations.ts'
import { bucket, isOn } from '../src/rollout.ts'

const rules = (sql: string) => checkMigration(sql).map((f) => f.rule)

test('additive changes pass', () => {
  assert.deepEqual(rules('alter table monitors add column display_name text;'), [])
  assert.deepEqual(rules('create index concurrently i on monitors (name);'), [])
  assert.deepEqual(rules(`alter table monitors add column region text not null default 'eu';`), [])
})

test('breaking and locking changes are flagged', () => {
  assert.deepEqual(rules('ALTER TABLE monitors\n  DROP COLUMN url;'), ['drop-column'])
  assert.deepEqual(rules('alter table monitors rename column a to b;'), ['rename'])
  assert.deepEqual(rules('create unique index i on monitors (name);'), ['index-not-concurrent'])
  assert.deepEqual(rules('alter table monitors add column region text not null;'), ['not-null-without-default'])
  assert.deepEqual(rules('alter table monitors alter column id type bigint;'), ['change-type'])
  assert.deepEqual(rules('alter table m add constraint c check (n > 0);'), ['constraint-validates'])
  assert.deepEqual(rules('alter table m add constraint c check (n > 0) not valid;'), [])
})

test('tables created in the same migration are exempt', () => {
  assert.deepEqual(rules('create table t (id int); create index i on t (id);'), [])
})

test('comments do not trigger rules, and "safe:" needs a reason', () => {
  assert.deepEqual(rules('-- drop table monitors;\nselect 1;'), [])
  assert.deepEqual(rules('-- safe: unused since v42\nalter table m drop column old;'), [])
  assert.deepEqual(rules('-- safe:\nalter table m drop column old;'), ['drop-column'])
})

test('rollouts are stable, monotonic and killable', () => {
  const orgs = Array.from({ length: 2000 }, (_, i) => `org-${i}`)
  const on = (percent: number) => orgs.filter((o) => isOn({ key: 'new-editor', enabled: true, percent }, o))
  const ten = on(10)
  const fifty = new Set(on(50))
  assert.ok(ten.length > 140 && ten.length < 260, `got ${ten.length}`)
  assert.ok(ten.every((o) => fifty.has(o)), 'raising the percentage never removes anyone')
  assert.equal(bucket('new-editor', 'acme'), bucket('new-editor', 'acme'))
  assert.equal(isOn({ key: 'x', enabled: true, percent: 0, allow: ['acme'] }, 'acme'), true)
  assert.equal(isOn({ key: 'x', enabled: false, percent: 100, allow: ['acme'] }, 'acme'), false)
})
