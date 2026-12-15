import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { discover, publish } from "../routes.mjs";
import { checkDefinitions } from "./account.mjs";

// Only closed grammar identifiers become SQL literals. No authored SQL fragments.
function literal(value) {
  if (typeof value !== "string" || !/^[a-z0-9-]+$/.test(value)) throw Error("Invalid policy literal");
  return "'" + value + "'";
}

export function contract(definition) {
  const {records,source} = definition;
  return createHash("sha256").update(JSON.stringify([records.resources,source.collection.resource,
    source.items.map(row => row.id).sort()])).digest("hex");
}

function fieldChecks(fields) {
  const keys = Object.keys(fields).map(literal);
  const checks = ["jsonb_typeof(fields) = 'object'", "fields - array[" + keys + "]::text[] = '{}'::jsonb"];
  for (const [name,rule] of Object.entries(fields)) {
    const key = literal(name);
    const text = "(fields ->> " + key + ")";
    checks.push("fields ? " + key, "jsonb_typeof(fields -> " + key + ") = '" +
      (rule.type === "boolean" ? "boolean" : "string") + "'");
    if (rule.type === "text") checks.push(text + " ~ '[^[:space:]]'", "length(" + text + ") <= " + rule.max);
    if (rule.type === "date") checks.push(text + " ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'",
      "to_char(" + text + "::date, 'YYYY-MM-DD') = " + text);
  }
  return checks.join(" and ");
}

export function compilePolicies(input = discover()) {
  const definition = publish(input);
  checkDefinitions(definition);
  const {source, records} = definition;
  const families = Object.entries(records.resources);
  const primary = source.items.map(row => literal(row.id));
  const constraints = families.map(([name,rule]) => {
    const parent = rule.parent === source.collection.resource
      ? "parent_family is null and parent_id is null and " +
        (primary.length ? "parent_key in (" + primary + ")" : "false")
      : "parent_family is not null and parent_family = " + literal(rule.parent) +
        " and parent_id is not null and parent_key = parent_id::text";
    return "(family = " + literal(name) + " and " + parent + " and " + fieldChecks(rule.fields) + ")";
  });
  function policy(operation) {
    const allowed = families.filter(([,def]) => def.permissions[operation] === "owner").map(([key]) => literal(key));
    return allowed.length ? "owner_id = (select auth.uid()) and family in (" + allowed + ")" : "false";
  }
  const nested = families.filter(([,def]) => def.parent !== source.collection.resource)
    .map(([key,def]) => "when " + literal(key) + " then " + literal(def.parent));
  const parent = nested.length ? "case p_family " + nested.join(" ") + " else null end" : "null";
  return `begin;
create schema if not exists trailbook_auth;
revoke all on schema trailbook_auth from public, anon, authenticated, service_role;
grant usage on schema trailbook_auth to authenticated;
create table if not exists trailbook_auth.records (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null, family text not null, parent_key text not null,
  parent_family text, parent_id uuid, revision integer not null check (revision > 0),
  fields jsonb not null, primary key(owner_id,id),
  unique(owner_id,family,id),
  foreign key(owner_id,parent_family,parent_id) references trailbook_auth.records(owner_id,family,id)
);
alter table trailbook_auth.records drop constraint if exists authored_fields;
alter table trailbook_auth.records add constraint authored_fields check ((
  ${constraints.join("\n  or ")}
) is true);
revoke all on trailbook_auth.records from public, anon, authenticated, service_role;
grant select, insert(id,family,parent_key,parent_family,parent_id,revision,fields),
  update(fields,revision) on trailbook_auth.records to authenticated;
alter table trailbook_auth.records enable row level security;
alter table trailbook_auth.records force row level security;
drop policy if exists authored_read on trailbook_auth.records;
drop policy if exists authored_create on trailbook_auth.records;
drop policy if exists authored_update on trailbook_auth.records;
create policy authored_read on trailbook_auth.records for select to authenticated using (${policy("read")});
create policy authored_create on trailbook_auth.records for insert to authenticated with check (${policy("create")});
create policy authored_update on trailbook_auth.records for update to authenticated
  using (${policy("update")}) with check (${policy("update")});

-- No owner filter here. The invoker's RLS policy is the read boundary.
create or replace function public.trailbook_snapshot() returns jsonb
language sql stable security invoker set search_path = '' as $snapshot$
  select jsonb_build_object('owner', auth.uid(), 'contract', '${contract(definition)}',
    'rows', coalesce(jsonb_agg(jsonb_build_object('owner',owner_id,'id',id,'family',family,
    'parent',parent_key,'revision',revision,'values',fields) order by id),'[]'::jsonb),
    'stamp', md5(coalesce(string_agg(id::text || ':' || revision::text, ',' order by id),'')))
  from trailbook_auth.records;
$snapshot$;

create or replace function public.trailbook_save(p_id uuid, p_family text, p_parent text,
  p_revision integer, p_fields jsonb, p_stamp text, p_contract text) returns uuid
language plpgsql volatile security invoker set search_path = '' as $save$
declare
  parent_kind text := ${parent};
  saved uuid;
  snapshot jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  snapshot := public.trailbook_snapshot();
  if p_contract is distinct from snapshot->>'contract' or p_stamp is distinct from snapshot->>'stamp'
    then raise sqlstate 'PT409' using message='Refresh required'; end if;
  if p_revision = 1 then
    insert into trailbook_auth.records(id,family,parent_key,parent_family,parent_id,revision,fields)
    values (p_id,p_family,p_parent,parent_kind,case when parent_kind is not null then p_parent::uuid end,1,p_fields)
    returning id into saved;
  else
    update trailbook_auth.records set fields=p_fields, revision=p_revision
    where id=p_id and family=p_family and parent_key=p_parent and revision=p_revision-1
    returning id into saved;
    if not found then raise sqlstate 'PT409' using message='Record unavailable'; end if;
  end if;
  return saved;
end;
$save$;
revoke all on function public.trailbook_snapshot(), public.trailbook_save(uuid,text,text,integer,jsonb,text,text)
  from public, anon, authenticated, service_role;
grant execute on function public.trailbook_snapshot(), public.trailbook_save(uuid,text,text,integer,jsonb,text,text)
  to authenticated;
notify pgrst, 'reload schema';
commit;`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(compilePolicies());
