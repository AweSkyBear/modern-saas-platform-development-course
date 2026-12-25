// Schema + row-level security. `app_user` is the role the application uses at runtime:
// it owns nothing and cannot bypass policies.
export const schema = /* sql */ `
create table organizations (
  id   uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null
);
create table monitors (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references organizations(id) on delete cascade,
  name       text not null,
  url        text not null,
  created_at timestamptz not null default now(),
  unique (org_id, id)                       -- target for the composite foreign key below
);
create index monitors_org_created on monitors (org_id, created_at desc);

create table incidents (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null,
  monitor_id uuid not null,
  title      text not null,
  -- An incident can only point at a monitor of the SAME organization.
  foreign key (org_id, monitor_id) references monitors (org_id, id) on delete cascade
);
create index incidents_org on incidents (org_id);

create function current_org() returns uuid language sql stable as
  $$ select nullif(current_setting('app.org_id', true), '')::uuid $$;

alter table monitors  enable row level security;
alter table monitors  force  row level security;
alter table incidents enable row level security;
alter table incidents force  row level security;
create policy tenant_isolation on monitors  using (org_id = current_org()) with check (org_id = current_org());
create policy tenant_isolation on incidents using (org_id = current_org()) with check (org_id = current_org());

create role app_user nologin;
grant select, insert, update, delete on monitors, incidents to app_user;
grant select on organizations to app_user;
`
