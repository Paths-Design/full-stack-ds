import { admit, feedbackFor } from "../composition.mjs";
import { validateFeedback } from "../validate.mjs";
import { accountPages, checkDefinitions } from "./account.mjs";
import { contract } from "./policies.mjs";
import { createHash } from "node:crypto";
import { discover, match, locationFor, publish } from "../routes.mjs";
import { bind, bindList, detailTemplates, wrap, validateResolved } from "../validate.mjs";
import { panorama } from "../panorama.mjs";
import { startAPI } from "./resources.mjs";

const fail = status => { throw Object.assign(Error("Cannot resolve request"), { status }); };

// Publish privately before replacing the active snapshot. In-flight requests
// retain their original API and templates until they finish.
export async function release(input = discover(), options = {}) {
  const definition = publish(structuredClone(input));
  checkDefinitions(definition);
  const feedback = feedbackFor(definition.records.feedback);
  validateFeedback(feedback);
  const { source, routes, records } = definition;
  const version = createHash("sha256").update(JSON.stringify([input,feedback])).digest("hex");
  const { title, themes, layout, header, collection } = source;
  const artwork = Object.fromEntries(Object.entries(themes).map(([key, palette]) =>
    [key, panorama(palette, key === "night")]));
  const api = options.resource ? { resource: options.resource, close: async () => {} }
    : await startAPI(source.items, collection, options);

  const fingerprint = contract(definition);
  function scope(user) {
    if (options.space?.login && user && user.space?.contract !== fingerprint) fail(409);
    return accountPages({ ...definition, space: user?.space ?? options.space, resource: api.resource, version });
  }
  async function resolve(path, query = new URLSearchParams(), principal = "", user) {
    const found = match(routes, path);
    if (!found) fail(404);
    const { route, params } = found;
    const mode = query.get("theme") === "night" ? "night" : "day";
    const page = Number(query.get("page") ?? 1);
    const filter = query.get("filter");
    const sort = query.get("sort") ?? undefined;
    const id = route.param ? params[route.param] : undefined;
    const selected = id ?? query.get("selected");
    const current = { theme: mode, selected, filter, sort, page };
    function link(to, values) {
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(values)) {
        if (value != null && !(key === "theme" && value === "day") && !(key === "page" && value === 1)) {
          search.set(key, value);
        }
      }
      return to + (search.size ? "?" + search : "");
    }
    let record, result;
    let view = structuredClone(route.page);
    const scopedPage = route.family ? await scope(user).page(found, user) : null;
    if (scopedPage) view = scopedPage.view;
    else if (route.operation === collection.resource + ".list") {
      result = await api.resource(route.operation, { field: collection.filter.field, filter, sort, page, size: options.size ?? 25 }, principal);
      [view] = bindList([view], result.rows, result.bindings);
    } else if (id || selected) {
      record = await api.resource(collection.resource + ".get", { id: selected }, principal);
      if (record.id !== selected) fail(502);
      if (id) view = bind(view, record);
    }

    // Resolve the same authored detail assignments used by the offline
    // planner. Only the stable record ID travels in a navigation URL.
    const initial = scopedPage?.initial ?? new Map();
    function assignments(node) {
      const set = node["fsds.Button"]?.set;
      if (set) for (const [name, value] of Object.entries(bind(set, record))) {
        if (initial.has(name) && initial.get(name) !== value) throw Error("Ambiguous assignment");
        initial.set(name, value);
      }
      node["fsds.Stack"]?.props.children.forEach(assignments);
    }
    if (record && !id) for (const template of detailTemplates(source)) assignments(template.tree);
    function transform(node) {
      const stack = node["fsds.Stack"];
      if (stack) stack.props.children = stack.props.children.map(transform).filter(Boolean);
      const field = node["fsds.Field"];
      if (field && initial.has(field.props.name)) field.initial = initial.get(field.props.name);
      const button = node["fsds.Button"];
      if (!button) return node;
      const { props, action, goto } = button;
      if (action === "save") return scopedPage?.writable ? node : null;
      if (action === "open") {
        if (!options.space) return null;
        return { "fsds.Button": {
          props: { ...props, children: user ? records.account.label : "Sign in" },
          href: user ? locationFor(routes, records.account.home) : "/session",
        } };
      }
      let href;
      if (action === "theme") href = link(path, { ...current, theme: mode === "night" ? "day" : "night" });
      else if (action === "reset") href = link(path, { theme: mode });
      else if (action === "filter") href = link(path, { ...current, filter: result.nextFilter, page: 1 });
      else if (action === "sort") href = link(path, { ...current, sort: result.nextSort, page: 1 });
      else href = link(locationFor(routes, goto, button.params), { theme: mode, selected: goto === source.start || (id && !button.set) ? null : selected });
      return { "fsds.Button": { props, href } };
    }
    const resolved = wrap(view, structuredClone(header));
    resolved.tree = transform(resolved.tree);
    if (user) {
      const append = (label, name, bindings) => {
        resolved.tree["fsds.Stack"].props.children[1]["fsds.Stack"].props.children.push({
          "fsds.Button": { props: { children: label, variant: "primary" },
            href: link(locationFor(routes,name,bindings), { theme:mode }) }
        });
      };
      for (const [family,def] of Object.entries(records.resources)) {
        if (route.family === def.parent && !route.list && params.id !== "new") {
          append(def.listLabel,def.list,{...params,[def.parentParam]:params.id});
        }
        if (def.permissions.create !== "owner") continue;
        if (id && def.parent === collection.resource) append(def.createLabel,def.edit,{[def.parentParam]:id,id:"new"});
        if (route.family === family && route.list && def.parent !== collection.resource)
          append(def.createLabel,def.edit,{...params,id:"new"});
      }
    }
    if (result) {
      const add = (name, index) => resolved.tree["fsds.Stack"].props.children[1]["fsds.Stack"].props.children.push({
        "fsds.Button": { props: { children: name, variant: "secondary" }, href: link(path, { ...current, page: index }) },
      });
      if (page > 1) add("Previous", page - 1);
      if (result.hasNext) add("Next", page + 1);
    }
    admit(resolved.tree,"resolved."+resolved.name);
    const data = JSON.stringify({ schema: 1, ...(scopedPage?.writable ? {feedback} : {}), version: scopedPage?.version ?? version, title, mode, layout, themes, artwork, start: resolved.name, pages: [resolved] });
    if (Buffer.byteLength(data) > 2097152) fail(502);
    return validateResolved(data);
  }
  return { version, home: locationFor(routes, records.account.home), privatePath: path => !!match(routes,path)?.route.family, resolve, save: (path,user,...args) => scope(user).save(path,user,...args), close: api.close };
}
