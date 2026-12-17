import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {discover} from "../routes.mjs";
import {compilePolicies} from "./policies.mjs";
import {accountHome,sessions,publicClient} from "./auth.mjs";
import {serve} from "./http.mjs";

test("compiler derives allowed families independently and rejects unrecognized rules", () => {
  const input = discover();
  const resources = input.records.resources;
  const original = compilePolicies(input);
  assert.equal(original,compilePolicies(discover()));
  assert.doesNotMatch(original,/security definer/i);
  resources.items.permissions.create = "deny";
  resources.trips.permissions.update = "deny";
  const sql = compilePolicies(input);
  const policy = name => sql.split("create policy authored_"+name)[1].split(";")[0];
  assert.match(policy("read"),/in \('trips','items'\)/);
  assert.match(policy("create"),/in \('trips'\)/);
  assert.match(policy("update"),/using .*in \('items'\).*with check .*in \('items'\)/);
  resources.trips.permissions.create = "deny";
  assert.match(compilePolicies(input),/for insert to authenticated with check \(false\)/);
  resources.items.permissions.read = "all";
  assert.throws(()=>compilePolicies(input),/Invalid resource/);
});

test("runtime accepts public client configuration only", () => {
  const ref = "a".repeat(20);
  const key = (role,project=ref) => "x."+Buffer.from(JSON.stringify({role,ref:project})).toString("base64url")+".x";
  assert.throws(()=>publicClient(ref,key("service_role")));
  assert.throws(()=>publicClient(ref,key("anon","other")));
  assert.throws(()=>publicClient(ref,"sb_secret_example"));
  assert.throws(()=>publicClient("localhost",key("anon")));
  assert.equal(typeof publicClient(ref,key("anon")).snapshot,"function");
});

test("session survives one server restart, fails closed on identity or schema drift and expires locally", async t => {
  const root = mkdtempSync(join(tmpdir(),"sessions-"));
  t.after(()=>rmSync(root,{recursive:true}));
  let expires_at = Math.floor(Date.now()/1000)+60;
  let snapshot = {owner:"A",rows:[],contract:"different"};
  const client = {
    signIn:async()=>({access_token:"access",expires_at,user:{id:"A",email:"test@example.com"}}),
    snapshot:async token=>{assert.equal(token,"access");return snapshot;}
  };
  const store = sessions(client,root,4100);
  const handle = await store.login("test","password");
  const path = join(root,"4100");
  assert.equal(statSync(join(path,readdirSync(path)[0])).mode & 0o777,0o600);
  assert.equal((await sessions(client,root,4100).identify(handle)).id,"A");
  assert.equal(await sessions(client,root,4101).identify(handle),undefined);
  const service = await serve({space:store});
  t.after(service.close);
  const get = () => fetch(service.url+"/trips",{headers:{authorization:"Bearer "+handle}});
  assert.equal((await get()).status,409);
  snapshot = {owner:"B",rows:[]};
  assert.equal((await get()).status,403);
  snapshot = {owner:"A",rows:[{owner:"B"}]};
  assert.equal((await get()).status,403);
  store.logout(handle);
  assert.equal((await get()).status,401);
  expires_at = 1;
  assert.equal(await store.identify(await store.login("test","password")),undefined);
  assert.deepEqual(readdirSync(path),[]);
});

test("native launch resolves the authored home after moving the list file", () => {
  const input = discover();
  input.files["itinerary/index.json"] = input.files["trips/index.json"];
  delete input.files["trips/index.json"];
  assert.equal(accountHome(input),"/itinerary");
  assert.equal(accountHome(),"/trips");
});
