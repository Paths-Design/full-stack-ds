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
  return { app, files };
}

export function publish({ app, files }) {
  if ("pages" in app || "detail" in app) throw Error("Pages belong in pages/");
  const routes = [];
  const pages = [];
  let detail;
  for (const file of Object.keys(files).sort()) {
    const parts = file.split("/");
    const leaf = parts.pop();
    if (!leaf.endsWith(".json") || !parts.every(part => slug.test(part))) throw Error("Invalid route " + file);
    const stem = leaf.slice(0, -5);
    const param = /^\[([a-z][a-z0-9]*)\]$/.exec(stem)?.[1];
    if (!param && !slug.test(stem)) throw Error("Invalid route " + file);
    if (!param && stem !== "index") parts.push(stem);
    const base = parts.length ? "/" + parts.join("/") : "";
    const path = param ? base + "/:" + param : base || "/";
    if (routes.some(r => r.path === path)) throw Error("Duplicate route " + path);
    const { operation, ...page } = files[file];
    if (param) {
      if (detail) throw Error("Ambiguous or additional dynamic route " + file);
      if (operation !== "hikes.get" || !/^([a-z][a-z0-9-]*)\{\{id\}\}$/.test(page.name)) throw Error("Invalid detail " + file);
      detail = page;
    } else {
      if (operation !== undefined && operation !== "hikes.list") throw Error("Unknown operation " + file);
      pages.push(page);
    }
    routes.push({ path, base, param, operation, page });
  }
  if (!detail) throw Error("Missing dynamic page");
  const source = { ...app, pages, detail };
  // Publication checks both branches with a representative record. Only
  // offline packaging expands every detail. Each delivered page is validated.
  validateItems(source.items);
  compile({ ...source, items: source.items.slice(0, 1) });
  const prefix = detail.name.slice(0, -6);
  for (const route of routes) {
    if (!route.param && route.page.name.startsWith(prefix)) throw Error("Reserved name " + route.page.name);
    if (!route.param && match(routes, route.path)?.route !== route) throw Error("Route mismatch");
    if (route.operation === "hikes.list" && route.page.tree["fsds.Stack"]?.frame !== "page") throw Error("List requires a page stack");
    let assignments = 0;
    function check(node) {
      if (!node || typeof node !== "object") return;
      if (node["fsds.Button"]?.set && (!route.param || ++assignments > 1)) {
        throw Error("Server navigation supports a single assignment button on the detail template");
      }
      if ((Object.hasOwn(node, "$each") || ["sort","filter"].includes(node["fsds.Button"]?.action))
        && route.operation !== "hikes.list") throw Error("Collection without list operation");
      for (const child of Object.values(node)) check(child);
    }
    check(route.page.tree);
  }
  const dynamic = routes.find(route => route.param);
  const reserved = new Set(routes.filter(route => !route.param).map(route => route.path));
  for (const item of source.items) {
    if (reserved.has(dynamic.base + "/" + item.id)) throw Error("Shadowed record " + item.id);
  }
  return { routes, source };
}

export function match(routes, path) {
  if (path !== "/" && (!path.startsWith("/") || !path.slice(1).split("/").every(part => slug.test(part)))) return;
  const exact = routes.find(r => !r.param && r.path === path);
  if (exact) return { route: exact, params: {} };
  const cut = path.lastIndexOf("/");
  const route = routes.find(r => r.param && r.base === path.slice(0, cut));
  if (route && path !== "/") return { route, params: { [route.param]: path.slice(cut + 1) } };
}

export function locationFor(routes, name) {
  const exact = routes.find(r => !r.param && r.page.name === name);
  if (exact) return exact.path;
  const detail = routes.find(r => r.param);
  const prefix = detail.page.name.slice(0, -6);
  const id = name.slice(prefix.length);
  if (!name.startsWith(prefix) || !slug.test(id)) throw Error("Unknown destination " + name);
  const path = detail.base + "/" + id;
  if (match(routes, path)?.route !== detail) throw Error("Shadowed destination " + name);
  return path;
}

export function readSource(directory = root) {
  return publish(discover(directory)).source;
}
