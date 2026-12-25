create table monitors (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  name text not null,
  url text not null
);
create index monitors_org on monitors (org_id);
