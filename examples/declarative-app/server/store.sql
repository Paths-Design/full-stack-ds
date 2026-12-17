-- One-time installation by the project operator. Refuse pre-existing objects.
begin;
create schema trailbook_demo;
revoke all on schema trailbook_demo from public, anon, authenticated, service_role;

create table trailbook_demo.accounts (
  owner_id uuid primary key,
  generation bigint not null default 0 check (generation >= 0)
);
create table trailbook_demo.records (
  owner_id uuid not null references trailbook_demo.accounts,
  id uuid not null,
  family text not null check (family ~ '^[a-z]+$'),
  parent_key text not null,
  parent_id uuid,
  revision bigint not null check (revision > 0),
  fields jsonb not null check (jsonb_typeof(fields) = 'object'),
  primary key (owner_id, id),
  foreign key (owner_id, parent_id) references trailbook_demo.records (owner_id, id),
  check (parent_id is null or (parent_key = parent_id::text and parent_id <> id))
);
revoke all on all tables in schema trailbook_demo from public, anon, authenticated, service_role;
alter table trailbook_demo.accounts enable row level security;
alter table trailbook_demo.records enable row level security;
commit;
