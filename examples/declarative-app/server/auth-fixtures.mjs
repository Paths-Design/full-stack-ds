// Opt-in operator harness. Only the two disposable password logins pass to
// the isolated test process. The application never needs the admin key.
import { randomUUID, randomBytes } from "node:crypto";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { discover } from "../routes.mjs";
import { compilePolicies } from "./policies.mjs";
import { database } from "./store.mjs";

const ref = process.env.TRAILBOOK_PROJECT;
const config = parseEnv(readFileSync(process.env.TRAILBOOK_ADMIN_ENV,"utf8"));
const base = "https://" + ref + ".supabase.co";
if (!/^[a-z0-9]{20}$/.test(ref) || config.NEXT_PUBLIC_SUPABASE_URL !== base) throw Error("Wrong project");
const key = config.SUPABASE_SERVICE_ROLE_KEY;
if (!key) throw Error("Missing fixture admin key");
const run = randomUUID();
const created = [];
async function admin(method, path, data) {
  const res = await fetch(base + "/auth/v1/admin/users" + path, {
    method, redirect:"error",signal:AbortSignal.timeout(15000),
    headers:{apikey:key, authorization:"Bearer "+key, "content-type":"application/json"},
    body:data && JSON.stringify(data)
  });
  if (!res.ok) throw Error("Fixture " + method + " returned " + res.status);
  if (method !== "DELETE") return res.json();
}
async function exercise() {
  const logins = [];
  for (const suffix of ["a","b"]) {
    const email = "trailbook-" + run + "-" + suffix + "@example.com";
    const password = randomBytes(32).toString("hex")+"Az!";
    const user = await admin("POST","",{email,password,email_confirm:true,app_metadata:{trailbook_fixture:run}});
    if (!user.id || user.email !== email || user.app_metadata?.trailbook_fixture !== run) throw Error("Unexpected fixture");
    created.push(user.id);
    logins.push({email,password});
  }
  console.log("Created",created.length,"confirmed disposable users");
  // Compare the installed policy with a more restrictive compilation in
  // one rolled-back transaction. No alternate policy becomes visible to clients.
  if (process.env.TRAILBOOK_PROBE_POLICIES === "1") {
    const definition = discover();
    const rule = definition.records.resources.items;
    rule.permissions.create = "deny";
    rule.permissions.update = "deny";
    const restricted = compilePolicies(definition).replace(/^begin;/,"").replace(/commit;$/,"");
    const trip = randomUUID(), item = randomUUID();
    if (!/^[a-f0-9-]{36}$/.test(created[0])) throw Error("Invalid fixture identity");
    await database(ref)(`begin;
      set local role authenticated;
      set local request.jwt.claim.sub = '${created[0]}';
      insert into trailbook_auth.records (id,family,parent_key,revision,fields)
        values ('${trip}','trips','fern',1,'{"date":"2027-07-15","meeting":"Test","packed":false}');
      insert into trailbook_auth.records (id,family,parent_key,parent_id,parent_family,revision,fields)
        values ('${item}','items','${trip}','${trip}','trips',1,'{"item":"A","ready":false}');
      reset role;
      ${restricted}
      set local role authenticated;
      do $test$
      begin
        if not exists (select from trailbook_auth.records where id='${item}') then raise exception 'Missing control row'; end if;
        update trailbook_auth.records set revision=2 where id='${item}';
        if found then raise exception 'Update should be denied'; end if;
        begin
          insert into trailbook_auth.records (id,family,parent_key,parent_id,parent_family,revision,fields)
            values ('${randomUUID()}','items','${trip}','${trip}','trips',1,'{"item":"B","ready":false}');
          raise exception 'Create should be denied';
        exception when insufficient_privilege then null;
        end;
        update trailbook_auth.records set revision=2 where id='${trip}';
        if not found then raise exception 'Parent update should be allowed'; end if;
      end;
      $test$;
      rollback;`);
    console.log("Rolled back permission change: child read allowed, update and insert denied, parent update allowed");
  }
  const {PATH,HOME,TMPDIR,TRAILBOOK_CAPTURE} = process.env;
  const child = spawn(process.execPath,["server/auth-browser.mjs"],{
    stdio:["pipe","inherit","inherit"],env:{PATH,HOME,TMPDIR,TRAILBOOK_CAPTURE,TRAILBOOK_PROJECT:ref}
  });
  const done = once(child,"exit");
  child.stdin.end(JSON.stringify(logins));
  const [status] = await done;
  if (status !== 0) throw Error("Auth scenario failed");
}
async function cleanup() {
  const results = await Promise.allSettled(created.map(async id => {
    const user = await admin("GET","/"+id);
    if (user.app_metadata?.trailbook_fixture !== run) throw Error("Unrecognized fixture");
    await admin("DELETE","/"+id);
  }));
  console.log("Removed",results.filter(r => r.status === "fulfilled").length,"of",created.length,"disposable users");
  if (results.some(r => r.status === "rejected")) throw Error("Check fixture cleanup for run " + run);
}

// Preserve the scenario failure even if disposable user cleanup also fails.
const failures = [];
for (const phase of [exercise, cleanup]) {
  try {
    await phase();
  } catch (error) {
    failures.push(error);
  }
}
if (failures.length === 1) throw failures[0];
if (failures.length) throw new AggregateError(failures, "Auth scenario and cleanup failed");
