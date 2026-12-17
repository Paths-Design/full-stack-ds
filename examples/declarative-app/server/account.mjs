import { createHash, randomBytes, randomUUID } from "node:crypto";
import { locationFor, match } from "../routes.mjs";
import { admit } from "../composition.mjs";
import { bind, bindList } from "../validate.mjs";

export function failure(status) {
  throw Object.assign(Error("Record request rejected"), { status });
}

export function workspace() {
  const accounts = new Map();
  const rows = new Map();
  return {
    rows,
    commit(row) { rows.set(row.id, row); },
    issue(name, token = randomBytes(24).toString("hex"), id = randomUUID()) {
      accounts.set(token, { id, name });
      return token;
    },
    identify(token) { return accounts.get(token); },
  };
}

function validateFields(fields, values) {
  if (!values || typeof values !== "object" || Array.isArray(values)
    || Object.keys(values).length !== Object.keys(fields).length) failure(422);
  for (const [key, rule] of Object.entries(fields)) {
    const v = values[key];
    if (!Object.hasOwn(values,key)) failure(422);
    const invalid = () => { throw Object.assign(Error("Invalid field"),{status:422,field:key,rule:rule.type}); };
    if (rule.type === "boolean") {
      if (typeof v !== "boolean") invalid();
    } else if (rule.type === "text") {
      if (typeof v !== "string" || !v.trim() || v.length > rule.max) invalid();
    } else if (rule.type === "date") {
      if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)
        || !Number.isFinite(Date.parse(v)) || new Date(v).toISOString().slice(0,10) !== v) invalid();
    } else invalid();
  }
}

function progressNode(progress, completed, total) {
  const label = progress.label + " · " + completed + " / " + total;
  return {"fsds.Progress":{props:{label,value:Math.round(100 * completed / total)}}};
}

// Validate the writable field boundary independently of rendering.
export function checkDefinitions({ records, source, routes }, index) {
  const { resources, account } = records;
  for (const name of Object.keys(records.progress ?? {})) {
    if (!Object.values(resources).some(def=>def.list===name)) throw Error("Invalid progress list");
  }
  if (!routes.some(r => r.list && r.page.name === account.home)) throw Error("Missing account home");
  for (const [family, def] of Object.entries(resources)) {
    const primary = source.collection.resource;
    const nested = def.parent !== primary;
    const parent = Object.hasOwn(resources,def.parent) && resources[def.parent];
    const keys = [];
    const seen = new Set();
    let current = family;
    while (current !== primary) {
      if (seen.has(current) || !Object.hasOwn(resources,current)) throw Error("Invalid parent chain");
      seen.add(current);
      const { parentParam, parent } = resources[current];
      if (!/^[a-z]+$/.test(parentParam) || keys.includes(parentParam) ||
        ["id","account","parentlabel","constructor"].includes(parentParam)) throw Error("Invalid parent parameter");
      keys.unshift(parentParam);
      current = parent;
    }
    const permissions = def.permissions;
    if (!/^[a-z]+$/.test(family) || family === primary ||
      Object.keys(permissions).sort().join() !== "create,read,update" ||
      permissions.read !== "owner" || ![permissions.create,permissions.update].every(p => ["owner","deny"].includes(p)) ||
      (nested ? parent.fields[def.parentLabel]?.type !== "text" : !Object.hasOwn(source.collection.columns,def.parentLabel)))
      throw Error("Invalid resource definition");
    const progress = records.progress?.[def.list];
    if (progress && (!Number.isSafeInteger(progress.position) || progress.position < 0 || def.fields[progress.field]?.type !== "boolean" ||
      typeof progress.label !== "string" || !progress.label.trim())) throw Error("Invalid progress binding");
    if (progress) admit(progressNode(progress,0,1),"resources.json.progress."+def.list,index);
    const members = routes.filter(r => r.family === family);
    const edit = members.find(r => !r.list && r.page.name === def.edit);
    const list = members.find(r => r.list && r.page.name === def.list);
    if (members.length !== 2 || !edit || !list || edit.params.join() !== [...keys,"id"].join()
      || list.params.join() !== (nested ? keys.join() : "")) throw Error("Invalid resource routes");
    const names = new Set();
    let saves = 0;
    function visit(node) {
      const field = node["fsds.Field"];
      if (field) {
        const name = field.props.name;
        if (!/^[a-z]+$/.test(name) || ["account","id","parent","parentlabel","owner","revision","constructor"].includes(name)
          || keys.includes(name) || names.has(name) || !Object.hasOwn(def.fields, name)) throw Error("Invalid field");
        const rule = def.fields[name];
        if (rule.labels !== undefined && (rule.type !== "boolean" ||
          Object.keys(rule.labels).sort().join() !== "false,true" ||
          !Object.values(rule.labels).every(v => typeof v === "string" && v.trim()))) throw Error("Invalid labels");
        const toggle = !!field.slots.control["fsds.Switch"];
        if (!["date","text","boolean"].includes(rule.type) || toggle !== (rule.type === "boolean")
          || typeof rule.default !== (toggle ? "boolean" : "string") ||
          (rule.type === "text" && (!Number.isSafeInteger(rule.max) || rule.max < 1 || rule.max > 1024))) throw Error("Invalid field type");
        names.add(name);
      }
      if (node["fsds.Button"]?.action === "save") saves++;
      node["fsds.Stack"]?.props.children.forEach(visit);
    }
    visit(edit.page.tree);
    const bindings = Object.fromEntries([...keys,"account","parentlabel"].map(key => [key,"sample"]));
    bind(edit.page,bindings);
    bindList([list.page],[{...bindings,id:"sample",...Object.fromEntries([...names].map(key => [key,"sample"]))}],bindings);
    if (saves !== 1 || names.size !== Object.keys(def.fields).length || !names.size) throw Error("Incomplete editor");
  }
}

function digest(...parts) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

// The caller resolves the parent through the same authorized read as a direct
// request. Neither owner nor parent can be assigned through form fields.
export function accountPages({ records, routes, space, resource, version }) {
  // Reconstruct the complete ancestry from stored records and compare every
  // supplied path parameter. Never accept a parent supplied by the form.
  async function ancestry(def, id, user, params) {
    const key = def.parentParam;
    if (Object.hasOwn(params,key) && params[key] !== id) failure(404);
    if (Object.hasOwn(records.resources,def.parent)) {
      const row = space.rows.get(id);
      if (!row || row.owner !== user.id || row.family !== def.parent) failure(404);
      const ancestor = await ancestry(records.resources[row.family], row.parent, user, params);
      return { label: row.values[def.parentLabel], params:{...ancestor.params,[key]:id},
        stamp:digest(ancestor.stamp,row.id,row.revision), chain:[...ancestor.chain,row] };
    }
    const principal = user.id;
    const row = await resource(def.parent + ".get", { id }, principal);
    if (row.id !== id) failure(502);
    return { label:row[def.parentLabel], params:{[key]:id}, stamp:row[def.parentLabel], chain:[] };
  }
  async function editor(found, user) {
    const {route, params} = found;
    const {id} = params;
    const def = records.resources[route.family];
    const key = params[def.parentParam];
    const context = await ancestry(def,key,user,params);
    if (id === "new" && def.permissions.create !== "owner") failure(403);
    const row = id === "new" ? null : space.rows.get(id);
    if (id !== "new" && (!row || row.family !== route.family || row.owner !== user.id || row.parent !== key)) failure(404);
    const revision = row?.revision ?? [...space.rows.values()].filter(item =>
      item.owner === user.id && item.family === route.family && item.parent === key).length;
    return { def, row, ...context, key, version: digest(version, user.id, route.family, key, id, context.stamp, revision) };
  }
  async function page(found, user) {
    if (!user || !space) failure(401);
    const { route } = found;
    const def = records.resources[route.family];
    if (route.list) {
      const progress = records.progress?.[def.list];
      const key = found.params[def.parentParam];
      const context = key && await ancestry(def,key,user,found.params);
      const rows = [];
      const revisions = [];
      let completed = 0;
      const labels = new Map();
      if (context) labels.set(key,context);
      for (const row of space.rows.values()) {
        if (row.owner !== user.id || row.family !== route.family || (key && row.parent !== key)) continue;
        if (!labels.has(row.parent)) {
          try { labels.set(row.parent, await ancestry(def,row.parent,user,found.params)); }
          catch (error) { if (error.status !== 404) throw error; labels.set(row.parent, null); }
        }
        const entry = labels.get(row.parent);
        if (!entry) continue;
        if (progress && row.values[progress.field]) completed++;
        const values = Object.fromEntries(Object.entries(def.fields).map(([name,rule]) =>
          [name, rule.labels?.[row.values[name]] ?? row.values[name]]));
        rows.push({ ...values, ...entry.params, id:row.id, parentlabel:entry.label });
        revisions.push([row.id,row.revision,entry.stamp]);
      }
      const [view] = bindList([route.page], rows, { ...found.params, account:user.name, parentlabel:context?.label });
      if (progress && rows.length) {
        view.tree["fsds.Stack"].props.children.splice(progress.position,0,progressNode(progress,completed,rows.length));
      }
      return { view, version:digest(version,user.id,route.family,context?.stamp,revisions) };
    }
    const state = await editor(found,user);
    const view = bind(route.page,{...state.params,account:user.name, parentlabel:state.label});
    const initial = new Map(Object.entries(def.fields).map(([key,rule]) => [key,state.row?.values[key] ?? rule.default]));
    return { view, initial, version:state.version, writable:!state.row || def.permissions.update === "owner" };
  }

  async function save(path, user, input, isCurrent) {
    if (!user || !space) failure(401);
    const found = match(routes,path);
    if (!found?.route.family || found.route.list) failure(405);
    if (!input || Object.keys(input).sort().join() !== "values,version") failure(422);
    const { route } = found;
    const state = await editor(found,user);
    const { row, def, key } = state;
    if (row && def.permissions.update !== "owner") failure(403);
    if (state.chain.some(item => space.rows.get(item.id) !== item)) failure(409);
    validateFields(def.fields, input.values);
    // Check the snapshot before dispatch. Persistent stores also compare the database generation.
    if (!isCurrent() || state.version !== input.version || (row && space.rows.get(row.id) !== row)) failure(409);
    if (!row && state.version !== digest(version, user.id, route.family, key, "new", state.stamp,
      [...space.rows.values()].filter(item => item.owner === user.id && item.family === route.family && item.parent === key).length)) failure(409);
    const id = row?.id ?? randomUUID();
    const location = locationFor(routes, def.edit, { ...state.params, id });
    await space.commit({ id, family:route.family, parent:key, owner:user.id, revision:(row?.revision ?? 0)+1,
      values:structuredClone(input.values) }, state.chain.length > 0);
    return { location };
  }
  return { page, save };
}
