import { createHash, randomBytes, randomUUID } from "node:crypto";
import { locationFor, match } from "../routes.mjs";
import { bind, bindList } from "../validate.mjs";

export function failure(status) {
  throw Object.assign(Error("Record request rejected"), { status });
}

export function workspace() {
  const accounts = new Map();
  const rows = new Map();
  return {
    rows,
    issue(name) {
      const token = randomBytes(24).toString("hex");
      accounts.set(token, { id: randomUUID(), name });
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
    if (rule.type === "boolean") {
      if (typeof v !== "boolean") failure(422);
    } else if (rule.type === "text") {
      if (typeof v !== "string" || !v.trim() || v.length > rule.max) failure(422);
    } else if (rule.type === "date") {
      if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)
        || !Number.isFinite(Date.parse(v)) || new Date(v).toISOString().slice(0,10) !== v) failure(422);
    } else failure(422);
  }
}

// Validate the writable field boundary independently of rendering.
export function checkDefinitions({ records, source, routes }) {
  const { resources, account } = records;
  if (!routes.some(r => r.list && r.page.name === account.home)) throw Error("Missing account home");
  for (const [family, def] of Object.entries(resources)) {
    if (!/^[a-z]+$/.test(family) || family === source.collection.resource || def.access !== "owner"
      || def.parent !== source.collection.resource || !Object.hasOwn(source.collection.columns,def.parentLabel))
      throw Error("Invalid resource definition");
    const edit = routes.find(r => r.family === family && !r.list && r.page.name === def.edit);
    if (!edit) throw Error("Missing editor");
    const names = new Set();
    let saves = 0;
    function visit(node) {
      const field = node["fsds.Field"];
      if (field) {
        const name = field.props.name;
        if (!/^[a-z]+$/.test(name) || ["account","id","parent","parentlabel","owner","revision","constructor"].includes(name)
          || names.has(name) || !Object.hasOwn(def.fields, name)) throw Error("Invalid field");
        const rule = def.fields[name];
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
    if (saves !== 1 || names.size !== Object.keys(def.fields).length || !names.size) throw Error("Incomplete editor");
  }
}

function digest(...parts) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

// The caller resolves the parent through the same authorized read as a direct
// request. Neither owner nor parent can be assigned through form fields.
export function accountPages({ records, routes, space, resource, version }) {
  async function parent(def, id, principal) {
    const row = await resource(def.parent + ".get", { id }, principal);
    if (row.id !== id) failure(502);
    return row[def.parentLabel];
  }
  async function editor(found, user) {
    const { route, params: { parent: key, id } } = found;
    const def = records.resources[route.family];
    const label = await parent(def, key, user.id);
    const row = id === "new" ? null : space.rows.get(id);
    if (id !== "new" && (!row || row.family !== route.family || row.owner !== user.id || row.parent !== key)) failure(404);
    const revision = row?.revision ?? [...space.rows.values()].filter(item =>
      item.owner === user.id && item.family === route.family && item.parent === key).length;
    return { def, row, label, key, version: digest(version, user.id, route.family, key, id, label, revision) };
  }
  async function page(found, user) {
    if (!user || !space) failure(401);
    const { route } = found;
    const def = records.resources[route.family];
    if (route.list) {
      const rows = [];
      const revisions = [];
      const labels = new Map();
      for (const row of space.rows.values()) {
        if (row.owner !== user.id || row.family !== route.family) continue;
        if (!labels.has(row.parent)) {
          try { labels.set(row.parent, await parent(def, row.parent, user.id)); }
          catch (error) { if (error.status !== 404) throw error; labels.set(row.parent, null); }
        }
        if (labels.get(row.parent) === null) continue;
        rows.push({ ...row.values, parent: row.parent, id: row.id, parentlabel: labels.get(row.parent) });
        revisions.push([row.id, row.revision, labels.get(row.parent)]);
      }
      const [view] = bindList([route.page], rows, { account: user.name });
      return { view, version: digest(version, user.id, revisions) };
    }
    const state = await editor(found,user);
    const view = bind(route.page,{account:user.name, parentlabel:state.label});
    const initial = new Map(Object.entries(def.fields).map(([key,rule]) => [key,state.row?.values[key] ?? rule.default]));
    return { view, initial, version: state.version };
  }

  async function save(path, user, input, isCurrent) {
    if (!user || !space) failure(401);
    const found = match(routes,path);
    if (!found?.route.family || found.route.list) failure(405);
    if (!input || Object.keys(input).sort().join() !== "values,version") failure(422);
    const { route } = found;
    const state = await editor(found,user);
    const { row, def, key } = state;
    validateFields(def.fields, input.values);
    // The final comparison and commit have no suspension point.
    if (!isCurrent() || state.version !== input.version || (row && space.rows.get(row.id) !== row)) failure(409);
    if (!row && state.version !== digest(version, user.id, route.family, key, "new", state.label,
      [...space.rows.values()].filter(item => item.owner === user.id && item.family === route.family && item.parent === key).length)) failure(409);
    const id = row?.id ?? randomUUID();
    const location = locationFor(routes, def.edit, { parent: key, id });
    space.rows.set(id, { id, family:route.family, parent:key, owner:user.id, revision:(row?.revision ?? 0)+1,
      values:structuredClone(input.values) });
    return { location };
  }
  return { page, save };
}
