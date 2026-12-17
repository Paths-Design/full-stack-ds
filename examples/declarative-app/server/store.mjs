import { execFile } from "node:child_process";
import { randomUUID, randomBytes } from "node:crypto";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, lstatSync, rmSync } from "node:fs";
import { promisify } from "node:util";
import { workspace, failure } from "./account.mjs";

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
function projectRef(ref) {
  if (!/^[a-z]{20}$/.test(ref)) throw Error("Expected a Supabase project ref");
  return ref;
}

// The CLI's login stays in its own credential store. The only local app secret
// is a random demo sign-in code. Never pass that code to the database.
export function profile(ref, directory = join(homedir(), ".config", "trailbook")) {
  const file = join(directory, projectRef(ref) + ".json");
  mkdirSync(directory, {recursive:true, mode:0o700});
  try {
    writeFileSync(file, JSON.stringify({ owner:randomUUID(), code:randomBytes(24).toString("hex") }),
      {flag:"wx", mode:0o600});
  } catch (error) { if (error.code !== "EEXIST") throw error; }
  const info = lstatSync(file);
  if (!info.isFile() || info.uid !== process.getuid() || (info.mode & 0o077)) throw Error("Expected private local profile");
  const identity = JSON.parse(readFileSync(file,"utf8"));
  if (!uuid.test(identity.owner) || !/^[a-f0-9]{48}$/.test(identity.code)) throw Error("Invalid local profile");
  return { ...identity, file };
}

export function database(ref) {
  projectRef(ref);
  return async sql => {
    // Keep data out of argv, logs and the checkout.
    const directory = mkdtempSync(join(tmpdir(),"trailbook-"));
    const file = join(directory,"request.sql");
    try {
      writeFileSync(file, sql, {mode:0o600});
      const { stdout } = await promisify(execFile)(process.env.SUPABASE_CLI || "supabase",
        ["db","query","--linked","--project-ref",ref,"--file",file,"-o","json"],
        {timeout:20000, maxBuffer:8388608, cwd:directory});
      const {rows} = JSON.parse(stdout);
      if (!Array.isArray(rows)) throw Error();
      return rows;
    } catch { throw Error("Supabase query failed. Check the local CLI login, project and schema."); }
    finally { rmSync(directory, {recursive:true}); }
  };
}

// The two adapters share one read model. Reload on startup and on a competing
// writer. Each acknowledged write has already committed in Postgres.
export async function persistentSpace(query, identity, name) {
  const {owner,code} = identity;
  if (!uuid.test(owner) || !/^[a-f0-9]{48}$/.test(code)) throw Error("Invalid account");
  const space = workspace();
  space.issue(name, code, owner);
  let generation;
  async function reload() {
    const result = await query(`select a.generation, r.id, r.family, r.parent_key as parent,
      r.revision, r.fields as values from trailbook_demo.accounts a
      left join trailbook_demo.records r using (owner_id)
      where a.owner_id = '${owner}' order by r.id`);
    generation = result[0]?.generation ?? 0;
    if (!Number.isSafeInteger(generation)) throw Error("Invalid generation");
    space.rows.clear();
    for (const {generation: _generation, ...row} of result) if (row.id) space.rows.set(row.id, {...row,owner});
  }
  await reload();
  let pending = false;
  space.commit = async (row, nested) => {
    if (pending) failure(409);
    if (row.owner !== owner || !uuid.test(row.id) || !/^[a-z]+$/.test(row.family)
      || !/^[a-z0-9-]+$/.test(row.parent) || (nested && !uuid.test(row.parent))
      || !Number.isSafeInteger(row.revision)) failure(422);
    pending = true;
    try {
      const data = Buffer.from(JSON.stringify(row.values)).toString("hex");
      // Atomic compare-and-swap also covers concurrent creations and a changed ancestor.
      const advance = generation === 0
        ? `insert into trailbook_demo.accounts(owner_id,generation) values ('${owner}',1)
           on conflict do nothing returning owner_id`
        : `update trailbook_demo.accounts set generation=generation+1
           where owner_id='${owner}' and generation=${generation} returning owner_id`;
      const result = await query(`with advanced as (${advance})
        insert into trailbook_demo.records as r(owner_id,id,family,parent_key,parent_id,revision,fields)
        select owner_id,'${row.id}','${row.family}','${row.parent}',${nested ? "'" + row.parent + "'" : "null"},
          ${row.revision}, convert_from(decode('${data}','hex'),'UTF8')::jsonb from advanced
        on conflict (owner_id,id) do update set fields=excluded.fields, revision=excluded.revision
        where r.revision+1=excluded.revision and r.family=excluded.family and r.parent_key=excluded.parent_key
        returning id`);
      if (result[0]?.id !== row.id) { await reload(); failure(409); }
      generation++;
      space.rows.set(row.id,row);
    } finally { pending = false; }
  };
  return space;
}
