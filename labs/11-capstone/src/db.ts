// Data layer: schema, row-level security, and the two doors into the database.
import { PGlite } from '@electric-sql/pglite'
import type { Transaction } from '@electric-sql/pglite'

export type Sql = Pick<Transaction, 'query'>

const schema = /* sql */ `
create table users (id uuid primary key default gen_random_uuid(), email text not null unique);
create table login_tokens (token_hash text primary key, email text not null, expires_at timestamptz not null);
create table sessions (
  id_hash text primary key, user_id uuid not null references users(id) on delete cascade, expires_at timestamptz not null);
create table organizations (
  id uuid primary key default gen_random_uuid(), slug text not null unique, name text not null,
  plan text not null default 'free' check (plan in ('free','team')));
create table memberships (
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('viewer','member','owner')),
  primary key (org_id, user_id));
create table monitors (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references organizations(id) on delete cascade,
  name text not null, url text not null, status text not null default 'up' check (status in ('up','down')),
  created_at timestamptz not null default now(), unique (org_id, id));
create table incidents (
  id uuid primary key default gen_random_uuid(), org_id uuid not null, monitor_id uuid not null,
  started_at timestamptz not null default now(), resolved_at timestamptz,
  foreign key (org_id, monitor_id) references monitors (org_id, id) on delete cascade);
create unique index one_open_incident on incidents (monitor_id) where resolved_at is null;
create index incidents_org on incidents (org_id, started_at desc);
create table audit_log (
  id bigint generated always as identity primary key, org_id uuid not null references organizations(id) on delete cascade,
  actor text not null, action text not null, target text not null, at timestamptz not null default now());
create index audit_org on audit_log (org_id, id desc);
create table jobs (
  id bigint generated always as identity primary key, kind text not null, payload jsonb not null,
  status text not null default 'queued' check (status in ('queued','done','dead')),
  attempts int not null default 0, run_at timestamptz not null default now(), last_error text, dedupe_key text unique);
create table processed_events (id text primary key, at timestamptz not null default now());

create function current_org() returns uuid language sql stable as
  $$ select nullif(current_setting('app.org_id', true), '')::uuid $$;
create role app_user nologin;
do $$ declare t text; begin
  foreach t in array array['monitors','incidents','audit_log'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy tenant on %I using (org_id = current_org()) with check (org_id = current_org())', t);
  end loop;
end $$;
grant select, insert, update, delete on monitors, incidents to app_user;
grant select, insert on audit_log to app_user;   -- append-only for the application
grant insert on jobs to app_user;
`

export async function createDb(dataDir?: string) {
  const db = new PGlite(dataDir)
  const { rows } = await db.query<{ ready: boolean }>(`select to_regclass('organizations') is not null as ready`)
  if (!rows[0]!.ready) await db.exec(schema)
  return db
}

/** Door 1: tenant code. Row-level security filters everything to one organization. */
export function withTenant<T>(db: PGlite, orgId: string, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec('set local role app_user')
    await tx.query(`select set_config('app.org_id', $1, true)`, [orgId])
    return fn(tx)
  })
}
// Door 2 is using `db` directly: identity, billing and the worker, which work across tenants.

export async function one<T>(sql: Sql, text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await sql.query<T>(text, params)).rows[0]
}
export const audit = (tx: Sql, orgId: string, actor: string, action: string, target: string) =>
  tx.query('insert into audit_log (org_id, actor, action, target) values ($1, $2, $3, $4)', [orgId, actor, action, target])
export const enqueue = (tx: Sql, kind: string, payload: unknown, dedupeKey: string) =>
  tx.query('insert into jobs (kind, payload, dedupe_key) values ($1, $2, $3) on conflict do nothing', [kind, JSON.stringify(payload), dedupeKey])
