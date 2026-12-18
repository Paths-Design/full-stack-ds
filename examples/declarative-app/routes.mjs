import { childrenOf, publicRows, rowKey } from "./related.mjs";
import { admit } from "./composition.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compile, validateItems } from "./validate.mjs";

export const root = fileURLToPath(new URL(".", import.meta.url));
const read = file => JSON.parse(readFileSync(file, "utf8"));
const slug = /^[a-z0-9][a-z0-9-]*$/;

// File names are the only path table. Names in the trees are stable references
// for navigation, independent of where a page lives on disk.
export function discover(directory = root) {
  const app = read(join(directory, "app.json"));
  const files = {};
  function visit(folder, prefix) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isSymbolicLink()) throw Error("Linked page " + path);
      if (entry.isDirectory()) visit(path, prefix + entry.name + "/");
      else if (entry.isFile() && entry.name.endsWith(".json")) files[prefix + entry.name] = read(path);
    }
  }
  visit(join(directory, "pages"), "");
  return { app, files, records: read(join(directory, "resources.json")) };
}

export function publish({ app, files, records }, starters) {
  if ("pages" in app || "detail" in app || "related" in app) throw Error("Pages belong in pages/");
  admit(app.header,"app.json.header");
  const routes = [];
  const pages = [];
  const details = [];
  for (const file of Object.keys(files).sort()) {
    if (!file.endsWith(".json")) throw Error("Invalid route " + file);
    const parts = file.slice(0, -5).split("/");
    if (parts.at(-1) === "index") parts.pop();
    const params = [];
    const segments = parts.map(part => {
      if (slug.test(part)) return part;
      const key = /^\[([a-z][a-z0-9]*)\]$/.exec(part)?.[1];
      if (!key || params.includes(key)) throw Error("Invalid route " + file);
      params.push(key);
      return ":" + key;
    });
    const path = "/" + segments.join("/");
    const pattern = path.replace(/:[a-z0-9]+/g, ":");
    if (routes.some(r => r.pattern === pattern)) throw Error("Duplicate route " + path);
    const { operation, parentPage, ...page } = files[file];
    const family = operation?.split(".")[0];
    const accountRoute = family && Object.hasOwn(records.resources, family);
    if (parentPage !== undefined) {
      if (!starters || !accountRoute || operation !== family + ".get" || !parentPage ||
          !/^[a-z][a-z0-9-]*$/.test(page.name) || segments.at(-1) !== ":id" || !file.endsWith("/[id].json"))
        throw Error("Expected a Vue related detail " + file);
      admit(page.tree,"pages/"+file+".tree",undefined,starters);
      routes.push({path, pattern, segments, params, operation, page, parentPage, resource:family});
      continue;
    }
    admit(page.tree, "pages/"+file+".tree", undefined, accountRoute ? undefined : starters);
    const route = { path, pattern, segments, params, operation, page };
    if (accountRoute) {
      const list = operation === family + ".list";
      if (!(list || operation === family + ".get") ||
          (!list && params.at(-1) !== "id")) throw Error("Invalid account operation");
      routes.push({ ...route, family, list });
      continue;
    }
    if (params.length > 1 || (params.length && !segments.at(-1).startsWith(":"))) throw Error("Invalid primary route");
    const [param] = params;
    const base = param ? path.slice(0, path.lastIndexOf("/")) : path;
    if (param) {
      if (operation !== app.collection.resource + ".get" || !/^([a-z][a-z0-9-]*)\{\{id\}\}$/.test(page.name)) throw Error("Invalid detail " + file);
      details.push(page);
    } else {
      if (operation !== undefined && operation !== app.collection.resource + ".list") throw Error("Unknown operation " + file);
      pages.push(page);
    }
    routes.push({ ...route, base, param });
  }
  if (!details.length) throw Error("Missing dynamic page");
  // Preserve the serialized single-template shape for existing runtime clients.
  const source = { ...app, pages, detail: details.length === 1 ? details[0] : details };
  const nested = routes.filter(r => r.parentPage).sort((a,b) => a.params.length - b.params.length);
  if (nested.length) {
    const options = childrenOf(app.collection.resource, records.resources);
    source.related = [];
    for (const route of nested) {
      const parent = routes.find(r => r.page.name === route.parentPage);
      const option = options.find(item => item.resource === route.resource);
      const previous = source.related.find(entry => entry.page.name === route.parentPage);
      if (!parent || !option || !(parent.param || previous) ||
          (previous?.resource ?? app.collection.resource) !== option.parent ||
          route.params.join() !== [...option.params,"id"].join() ||
          !route.path.startsWith(parent.path.slice(0,parent.path.lastIndexOf("/")) + "/:" + option.param + "/") ||
          route.segments.length < parent.segments.length + 2)
        throw Error("Invalid parent route " + route.path);
      const parents = new Set((previous?.rows ?? source.items).map(row => rowKey([...(previous?.params ?? []),"id"],row)));
      const rows = publicRows(records.resources[option.resource],option,
        records.examples?.[option.resource] ?? [],parents);
      route.identities = new Set(rows.map(row => rowKey(route.params,row)));
      source.related.push({...option, rows, parentPage:route.parentPage, page:route.page});
    }
  }
  // Publication checks both branches with a representative record. Only
  // offline packaging expands every detail. Each delivered page is validated.
  validateItems(source.items, app.collection);
  compile({ ...source, items: source.items.slice(0, 1) }, {}, starters);
  const prefixes = details.map(page => page.name.slice(0, -"{{id}}".length));
  for (const prefix of prefixes) {
    if (prefixes.some(other => other !== prefix && prefix.startsWith(other)))
      throw Error("Ambiguous detail name prefix " + prefix);
  }
  if (new Set(routes.map(r => r.page.name)).size !== routes.length) throw Error("Duplicate page name");
  routes.sort((a,b) => {
    for (let i = 0; i < Math.min(a.segments.length, b.segments.length); i++) {
      const diff = Number(a.segments[i].startsWith(":")) - Number(b.segments[i].startsWith(":"));
      if (diff) return diff;
    }
    return 0;
  });
  // A selected record travels without a template id. Its assignment must
  // have a single author across all detail routes.
  let assignments = 0;
  for (const route of routes) {
    if (route.family) continue;
    if (route.parentPage) {
      for (const row of source.related.find(item => item.page === route.page).rows) {
        locationFor(routes,route.page.name,row);
      }
    }
    if (!route.param && (prefixes.some(prefix => route.page.name.startsWith(prefix)) || (nested.length && route.page.name.startsWith("related-")))) throw Error("Reserved name " + route.page.name);
    if (!route.params.length && match(routes, route.path)?.route !== route) throw Error("Route mismatch");
    if (route.operation === app.collection.resource + ".list" && route.page.tree["fsds.Stack"]?.frame !== "page") throw Error("List requires a page stack");
    function check(node) {
      if (!node || typeof node !== "object") return;
      if (source.related && node["fsds.Button"]?.goto?.startsWith("related-"))
        throw Error("Use a scoped related destination");
      if (node["fsds.Button"]?.set && (!route.param || ++assignments > 1)) {
        throw Error("Server navigation supports a single assignment button across detail templates");
      }
      if (((Object.hasOwn(node, "$each") && !(node.destination && (route.param || route.parentPage))) || ["sort","filter"].includes(node["fsds.Button"]?.action))
        && route.operation !== app.collection.resource + ".list") throw Error("Collection without list operation");
      for (const child of Object.values(node)) check(child);
    }
    check(route.page.tree);
  }
  const reserved = new Set(routes.filter(route => !route.params.length).map(route => route.path));
  for (const dynamic of routes.filter(route => route.param)) {
    for (const item of source.items) {
      if (reserved.has(dynamic.base + "/" + item.id)) throw Error("Shadowed record " + item.id);
    }
  }
  return { routes, source, records };
}

export function match(routes, path) {
  if (path !== "/" && (!path.startsWith("/") || !path.slice(1).split("/").every(part => slug.test(part)))) return;
  const parts = path === "/" ? [] : path.slice(1).split("/");
  for (const route of routes) {
    if (route.segments.length !== parts.length) continue;
    const params = {};
    if (route.segments.every((part,i) => {
      if (!part.startsWith(":")) return part === parts[i];
      params[part.slice(1)] = parts[i];
      return true;
    })) {
      if (route.identities && !route.identities.has(rowKey(route.params,params))) return;
      return { route, params };
    }
  }
}

export function locationFor(routes, name, params = {}) {
  const exact = routes.find(r => r.page.name === name);
  if (exact) {
    const path = exact.path.replace(/:([a-z0-9]+)/g, (_, key) => {
      if (!Object.hasOwn(params, key) || typeof params[key] !== "string" || !slug.test(params[key])) throw Error("Missing parameter " + key);
      return params[key];
    });
    if (exact.identities && !exact.identities.has(rowKey(exact.params,params))) throw Error("Unknown related record");
    if (match(routes, path)?.route !== exact) throw Error("Shadowed destination " + name);
    return path;
  }
  const detail = routes.find(r => r.param && name.startsWith(r.page.name.slice(0, -"{{id}}".length)));
  if (!detail) throw Error("Unknown destination " + name);
  const id = name.slice(detail.page.name.length - "{{id}}".length);
  if (!slug.test(id)) throw Error("Unknown destination " + name);
  const path = detail.base + "/" + id;
  if (match(routes, path)?.route !== detail) throw Error("Shadowed destination " + name);
  return path;
}

export function readSource(directory = root, starters) {
  return publish(discover(directory), starters).source;
}
