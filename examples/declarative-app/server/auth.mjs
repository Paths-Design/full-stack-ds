import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { failure } from "./account.mjs";
import { serve } from "./http.mjs";
import { discover, publish, locationFor } from "../routes.mjs";

export function accountHome(input = discover()) {
  const {routes, records} = publish(input);
  return locationFor(routes,records.account.home);
}

export function publicClient(project, key) {
  if (!/^[a-z0-9]{20}$/.test(project) || !key) throw Error("Missing Supabase client configuration");
  if (!key.startsWith("sb_publishable_")) {
    const payload = JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64url"));
    if (payload.role !== "anon" || payload.ref !== project) throw Error("Expected this project's public key");
  }
  const url = "https://" + project + ".supabase.co";
  async function request(path, data, token) {
    let response;
    try {
      response = await fetch(url + path, { method:"POST", redirect:"error", signal:AbortSignal.timeout(8000),
        headers: { apikey:key, "content-type":"application/json", ...(token && {authorization:"Bearer " + token}) },
        body:JSON.stringify(data) });
    } catch { failure(502); }
    if (!response.ok) {
      if (response.status === 401 || path.startsWith("/auth/")) failure(401);
      if ([403,409].includes(response.status)) failure(response.status);
      failure(response.status === 400 ? 422 : 502);
    }
    return response.json();
  }
  return {
    signIn: (email,password) => request("/auth/v1/token?grant_type=password",{email,password}),
    snapshot: token => request("/rest/v1/rpc/trailbook_snapshot",{},token),
    write: (token,args) => request("/rest/v1/rpc/trailbook_save",args,token),
  };
}

// Only an opaque handle leaves the server. The JWT is verified by the data API
// on every read. Session files survive a restart until sign-out or JWT expiry.
export function sessions(client, root, port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid session port");
  const directory = join(root,String(port));
  mkdirSync(directory,{recursive:true,mode:0o700});
  const file = handle => join(directory,createHash("sha256").update(handle).digest("hex"));
  function logout(handle) {
    if (!handle) return;
    try { unlinkSync(file(handle)); } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return {
    logout,
    async login(email,password) {
      if (!email || !password) failure(401);
      const {access_token,expires_at,user} = await client.signIn(email,password);
      if (!access_token || !Number.isSafeInteger(expires_at) || !user?.id) failure(401);
      const handle = randomBytes(24).toString("hex");
      writeFileSync(file(handle), JSON.stringify({token:access_token,expires:expires_at,id:user.id,name:user.email}),
        {flag:"wx",mode:0o600});
      return handle;
    },
    async identify(handle) {
      if (!/^[a-f0-9]{48}$/.test(handle)) return;
      let session;
      try { session = JSON.parse(readFileSync(file(handle),"utf8")); }
      catch (error) { if (error.code === "ENOENT") return; throw error; }
      if (Date.now() >= session.expires * 1000) { logout(handle); return; }
      const {token,id,name} = session;
      let data;
      try { data = await client.snapshot(token); }
      catch (error) { if (error.status === 401) { logout(handle); return; } throw error; }
      if (data.owner !== id || !data.rows.every(row => row.owner === id)) failure(403);
      return {id,name,space:{
        contract:data.contract,
        rows:new Map(data.rows.map(row => [row.id,row])),
        async commit(row) {
          if (row.owner !== id) failure(403);
          const saved = await client.write(token,{p_id:row.id,p_family:row.family,p_parent:row.parent,
            p_fields:row.values,p_revision:row.revision,p_stamp:data.stamp,p_contract:data.contract});
          if (saved !== row.id) failure(409);
        }
      }};
    }
  };
}

export function configuredClient() {
  const project = process.env.TRAILBOOK_PROJECT;
  if (!/^[a-z0-9]{20}$/.test(project)) throw Error("Set TRAILBOOK_PROJECT");
  const directory = join(homedir(),".config","trailbook");
  const key = process.env.TRAILBOOK_PUBLIC_KEY || readFileSync(join(directory,project+".public"),"utf8").trim();
  return {client:publicClient(project,key),directory:join(directory,project+".sessions")};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {client,directory} = configuredClient();
  const port = Number(process.argv[3] ?? 4173);
  const space = sessions(client,directory,port);
  const target = process.argv[2];
  if (target === "native") {
    if (process.stdin.isTTY) throw Error("Pipe email and password on separate lines from a hidden prompt");
    const lines = readFileSync(0,"utf8").split(/\r?\n/);
    const handle = await space.login(lines[0],lines[1]);
    const {spawn} = await import("node:child_process");
    const { HOME, PATH, TMPDIR } = process.env;
    const child = spawn("dist/Trailbook.app/Contents/MacOS/Trailbook",["--server","http://127.0.0.1:"+port+accountHome()],
      {env:{HOME,PATH,TMPDIR,TRAILBOOK_SESSION:handle},stdio:"inherit"});
    child.on("exit",code => { space.logout(handle); process.exitCode = code ?? 1; });
  } else {
    const server = await serve({space,target,port});
    console.log("Listening",server.url+"/session");
  }
}
