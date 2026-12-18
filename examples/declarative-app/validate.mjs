import { detailGraph } from "./related.mjs";
import { panorama } from "./panorama.mjs";
import { project } from "./collection.mjs";
import { validateDesign } from "./layer-design.mjs";
import { fieldsFor, validateEdits } from "./properties.mjs";
import { validateBindings } from "./binding-values.mjs";

// Portable across Node, browsers and the embedded JavaScriptCore context.
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
assert.equal = (a, b, path) => assert(a === b, path);
assert.deepEqual = (a, b, path) => assert(a.length === b.length && a.every((value, i) => value === b[i]), path);

function shape(object, keys, path) {
  assert(object && typeof object === "object" && !Array.isArray(object), path);
  assert.deepEqual(Object.keys(object).sort(), keys.split(" ").filter(Boolean).sort(), path);
}

function text(value, path) {
  assert(typeof value === "string" && value.trim(), path);
}

function choice(value, choices, path) {
  assert(choices.includes(value), path);
}

// Only a target with an installed starter table can admit a usage reference.
// Page JSON chooses a name. It cannot supply a Vue tag, URL, callback or props.
export function usageName(ref, body, starters) {
  if (!body || !Object.hasOwn(body, "usage")) return;
  const name = ref.slice(5);
  assert(ref.startsWith("fsds.") && starters && Object.hasOwn(starters, name),
    "unsupported usage " + ref + " for this target");
  shape(body, "usage" + (Object.hasOwn(body, "edits") ? " edits" : "") +
    (Object.hasOwn(body, "bindings") ? " bindings" : "") +
    (Object.hasOwn(body, "design") ? " design" : "") +
    (Object.hasOwn(body, "variables") ? " variables" : ""), ref);
  if (Object.hasOwn(body, "design")) validateDesign(ref, body.design);
  if (Object.hasOwn(body, "variables")) {
    const keys = body.variables;
    const fields = fieldsFor(starters[name], false);
    assert(Array.isArray(keys) && keys.length && new Set(keys).size === keys.length &&
      keys.every(key => Object.hasOwn(body.edits?.values ?? {}, key) &&
        fields.some(f => f.key === key && f.kind === "text")), "Unknown slot variable");
  }
  if (Object.hasOwn(body,"bindings")) validateBindings(starters[name],body.bindings);
  assert.equal(body.usage, "starter", "unsupported usage for " + ref);
  if (Object.hasOwn(body,"edits")) validateEdits(starters[name], body.edits);
  return name;
}

// Portable builds have no extra capabilities. Resolved server pages and
// controls inside a Field always use the original, stricter vocabulary.
function validatePages(app, resolved = false, starters) {
  shape(app, "title start pages", "app");
  text(app.title, "title");
  assert(Array.isArray(app.pages), "pages");
  const routes = new Map();
  const fields = new Map();
  for (const { name } of app.pages) {
    text(name, "page.name");
    assert(/^[a-z][a-z0-9-]*$/.test(name), "page identifier");
    assert(!routes.has(name), "duplicate page " + name);
    routes.set(name, new Set());
  }
  assert(routes.has(app.start), "unknown start");

  const writes = new Set();
  for (const page of app.pages) {
    shape(page, "name description tree", page.name);
    text(page.description, page.name + ".description");
    const seen = new Set();

    function visit(node, path, controlName) {
      const [ref] = Object.keys(node);
      shape(node, ref, path);
      let body = node[ref];
      const here = path + "." + ref;
      const props = body.props;
      if (!controlName && !resolved && usageName(ref, body, starters)) return;
      if (Object.hasOwn(body,"design")) {
        assert(!resolved && starters, "unsupported layer design for " + ref);
        validateDesign(ref, body.design);
        body = {...body};
        delete body.design;
      }
      if (Object.hasOwn(body,"bindings")) {
        assert(!resolved && starters && ref.startsWith("fsds.") && Object.hasOwn(starters,ref.slice(5)), "unsupported bindings for " + ref);
        validateBindings(starters[ref.slice(5)], body.bindings);
        body = {...body};
        delete body.bindings;
      }
      if (Object.hasOwn(body, "edits")) {
        assert(!resolved && starters && Object.hasOwn(starters,ref.slice(5)), "unsupported edits for " + ref);
        validateEdits(starters[ref.slice(5)], body.edits, true);
        body = {...body};
        delete body.edits;
      }
      if (controlName) {
        choice(ref, ["fsds.Input", "fsds.Switch"], here);
        assert.equal(props.name, controlName, here);
        const signature = [ref, props.defaultChecked];
        if (fields.has(controlName)) assert.deepEqual(fields.get(controlName), signature, here + " conflicts with " + fields.get(controlName)[0]);
        fields.set(controlName, signature);
      }
      switch (ref) {
        case "fsds.Stack":
          if (Object.hasOwn(body, "frame")) {
            shape(body, "props frame", here);
            choice(body.frame, props.variant === "horizontal" ? ["bar", "panel", "actions"] : ["page", "sheet", "group"], here);
          } else shape(body, "props", here);
          shape(props, "variant children", here);
          choice(props.variant, presentation[ref].variant, here);
          assert(Array.isArray(props.children) && props.children.length, here);
          props.children.forEach((child, i) => visit(child, here + "[" + i + "]"));
          break;
        case "fsds.Text":
          shape(body, "props", here);
          shape(props, "variant size weight children", here);
          choice(props.variant, presentation[ref].variant, here);
          choice(props.size, presentation[ref].size, here);
          choice(props.weight, presentation[ref].weight, here);
          text(props.children, here);
          break;
        case "fsds.Button":
          if (resolved && body.action === "save") {
            shape(body, "props action", here);
          } else if (resolved) {
            shape(body, "props href", here);
            assert(typeof body.href === "string" && /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?(?:\?[a-zA-Z0-9%+&_.=*-]+)?$/.test(body.href), here);
          } else if (Object.hasOwn(body, "action")) {
            shape(body, "props action", here);
            choice(body.action, ["theme", "open", "filter", "sort", "reset", ...(starters ? ["none"] : [])], here);
          } else if (Object.hasOwn(body, "set")) {
            shape(body, "props goto set", here);
            assert(body.set && typeof body.set === "object" && !Array.isArray(body.set) && Object.keys(body.set).length, here);
            for (const [key, value] of Object.entries(body.set)) {
              text(value, here);
              writes.add(key);
            }
          } else shape(body, "props goto", here);
          shape(props, "variant children", here);
          choice(props.variant, buttonVariants, here);
          text(props.children, here);
          if (resolved || body.action) break;
          assert(routes.has(body.goto), here + " unknown destination");
          routes.get(page.name).add(body.goto);
          break;
        case "fsds.Field":
          if (resolved && Object.hasOwn(body, "initial")) {
            shape(body, "props slots initial", here);
            assert(typeof body.initial === (body.slots.control["fsds.Switch"] ? "boolean" : "string"), here);
          } else shape(body, "props slots", here);
          shape(props, "name", here);
          text(props.name, here);
          assert(!seen.has(props.name), here + " duplicate field");
          seen.add(props.name);
          shape(body.slots, "label control", here);
          text(body.slots.label, here);
          visit(body.slots.control, here + ".control", props.name);
          break;
        case "fsds.Input":
          assert(controlName, here);
          shape(body, "props", here);
          shape(props, "name placeholder", here);
          text(props.placeholder, here);
          break;
        case "fsds.Switch":
          assert(controlName, here);
          shape(body, "props", here);
          shape(props, "name defaultChecked", here);
          assert.equal(typeof props.defaultChecked, "boolean", here);
          break;
        case "fsds.Progress":
          assert(resolved,here);
          shape(body,"props",here);
          shape(props,"value label",here);
          assert(Number.isFinite(props.value) && props.value >= 0 && props.value <= 100, here);
          text(props.label,here);
          break;
        case "app.Panorama":
        case "fsds.Divider":
          shape(body, "", here);
          break;
        default:
          throw new Error("unsupported " + here);
      }
    }
    visit(page.tree, page.name);
  }
  for (const key of writes) assert.equal(fields.get(key)?.[0], "fsds.Input", "unknown text field " + key);
  const reachable = new Set([app.start]);
  for (const name of reachable) {
    for (const target of routes.get(name)) reachable.add(target);
  }
  assert.equal(reachable.size, routes.size, "unreachable page");
}



const buttonVariants = ["primary","secondary","tertiary","ghost","destructive","outline"];
// One vocabulary for the portable validator and the page inspector.
export const presentation = {
  "fsds.Text": { variant: ["headline","body","caption"], size: ["xl","md","sm"], weight: ["semibold","normal"] },
  "fsds.Button": { variant: buttonVariants },
  "fsds.Stack": { variant: ["horizontal","vertical"] },
};

export function validateFeedback(value) {
  shape(value,"pending dirty updated stale retry failed invalid saved dialog","feedback");
  for (const key of ["pending","dirty","updated","stale","retry","failed","invalid"]) text(value[key],key);
  shape(value.saved,"fsds.Toast","saved");
  const toast = value.saved["fsds.Toast"];
  shape(toast,"props","Toast");
  shape(toast.props,"open variant title regionLabel dismissLabel","Toast");
  text(toast.props.regionLabel,"Toast.regionLabel");
  text(toast.props.dismissLabel,"Toast.dismissLabel");
  assert(toast.props.open === true && toast.props.variant === "success","Toast");
  text(toast.props.title,"Toast.title");
  shape(value.dialog,"fsds.Dialog","conflict");
  const dialog = value.dialog["fsds.Dialog"];
  shape(dialog,"props slots","Dialog");
  shape(dialog.props,"open size dismissible children closeLabel","Dialog.props");
  text(dialog.props.closeLabel,"Dialog.closeLabel");
  assert(dialog.props.open === true && dialog.props.dismissible === true && dialog.props.size === "md","Dialog.props");
  shape(dialog.slots,"title footer","Dialog.slots");
  text(dialog.slots.title,"Dialog.title");
  shape(dialog.props.children,"fsds.Text","Dialog.body");
  const body = dialog.props.children["fsds.Text"];
  shape(body,"props","Dialog.body");
  shape(body.props,"variant children","Dialog.Text");
  assert(body.props.variant === "body","Dialog.Text.variant");
  text(body.props.children,"Dialog.Text.children");
  shape(dialog.slots.footer,"fsds.Button","Dialog.footer");
  const button = dialog.slots.footer["fsds.Button"];
  shape(button,"props action","Dialog.Button");
  shape(button.props,"variant children","Dialog.Button.props");
  choice(button.props.variant,buttonVariants,"Dialog.Button.variant");
  text(button.props.children,"Dialog.Button.children");
  assert(button.action === "reload","Dialog.Button.action");
}

const colors = "paper surface ink muted accent contrast line sky sun far mid near pine";

// Bind strings once. Values are never re-parsed as markup or template expressions.
// Recipe text is literal unless a specific, admitted text field is opted in.
function resolveMembers(value, resolve) {
  const result = Object.fromEntries(Object.entries(value).map(([key, child]) =>
    [key, ["edits", "bindings", "variables", "design"].includes(key) ? child : resolve(child)]));
  if (Object.hasOwn(value, "variables") && value.usage === "starter") {
    const values = {...value.edits?.values};
    assert(Array.isArray(value.variables), "Invalid slot variables");
    for (const key of value.variables) {
      assert(typeof key === "string" && Object.hasOwn(values,key) && typeof values[key] === "string", "Unknown slot variable");
      values[key] = resolve(values[key]);
    }
    result.edits = {...value.edits, values};
  }
  return result;
}

export function bind(template, item) {
  if (Array.isArray(template)) return template.map(child => bind(child, item));
  if (typeof template === "string") {
    const pattern = /\{\{([a-z]+)\}\}/g;
    assert(!/[{}]/.test(template.replace(pattern, "")), "invalid interpolation");
    return template.replace(pattern, (_, key) => {
      assert(Object.hasOwn(item, key), "unknown binding " + key);
      return item[key];
    });
  }
  if (!template || typeof template !== "object") return template;
  return resolveMembers(template, value => bind(value, item));
}

export function detailTemplates({ detail }) {
  const templates = Array.isArray(detail) ? detail : [detail];
  assert(templates.length > 0, "missing detail template");
  return templates;
}

function expand(source, items, query, mode) {
  const { pages, header } = source;
  const { rows, bindings, selection } = project(source.collection, items, query);
  const list = bindList(pages, rows, bindings);
  const details = source.related ? detailGraph(source, rows, bind, mode).pages()
    : detailTemplates(source).flatMap(template => rows.map(item => bind(template, item)));
  const result = [...list, ...details].map(page => wrap(page, header));
  return { pages: result, selection };
}

export function wrap(page, header) {
  return { ...page, tree: { "fsds.Stack": { frame: "page", props: { variant: "vertical", children: [header, page.tree] } } } };
}

export function bindList(pages, rows, bindings) {
  function walk(value) {
    if (Array.isArray(value)) return value.flatMap(child => {
      if (!Object.hasOwn(child, "$each")) return [walk(child)];
      shape(child, "$each empty", "collection");
      return rows.length ? rows.map(item => bind(child.$each, item)) : [child.empty];
    });
    if (typeof value === "string") return bind(value, bindings);
    if (!value || typeof value !== "object") return value;
    return resolveMembers(value, walk);
  }
  return walk(pages);
}

function validateAppearance(layout, themes) {
  shape(layout, "width inset radius controlRadius padding gap tight inline banner headline" + (Object.hasOwn(layout,"body") ? " body caption" : ""), "layout");
  for (const size of Object.values(layout)) {
    assert(Number.isSafeInteger(size) && size > 0 && size <= 2048, "invalid dimension");
  }
  shape(themes, "day night", "themes");
  for (const palette of Object.values(themes)) {
    shape(palette, colors, "palette");
    for (const value of Object.values(palette)) {
      assert(typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value), "invalid color");
    }
  }
}

export function validateItems(items, collection) {
  const columns = Object.keys(collection.columns).join(" ");
  assert(Array.isArray(items), "expected an array of records");
  const ids = new Set();
  for (const item of items) {
    shape(item, columns, "record");
    for (const value of Object.values(item)) text(value, "record value");
    assert(/^[a-z0-9][a-z0-9-]*$/.test(item.id), "invalid record id");
    assert(!ids.has(item.id), "duplicate record id");
    ids.add(item.id);
  }
}

export function validateResolved(raw) {
  const app = JSON.parse(raw);
  const feedback = Object.hasOwn(app,"feedback");
  shape(app, "schema version title start layout themes artwork pages mode" + (feedback ? " feedback" : ""), "response");
  if (feedback) validateFeedback(app.feedback);
  assert(app.schema === 1 && typeof app.version === "string" && /^[a-f0-9]{64}$/.test(app.version), "version");
  choice(app.mode, ["day", "night"], "mode");
  validateAppearance(app.layout, app.themes);
  shape(app.artwork, "day night", "artwork");
  for (const mode of ["day", "night"]) {
    assert.equal(app.artwork[mode], panorama(app.themes[mode], mode === "night"), "artwork");
  }
  const { title, start, pages } = app;
  assert(Array.isArray(pages) && pages.length === 1, "single page");
  validatePages({ title, start, pages }, true);
  return app;
}

export function compile(source, query = {}, starters) {
  const related = Object.hasOwn(source, "related");
  if (related) assert(starters && Array.isArray(source.related) && source.related.length, "Expected Vue related templates");
  shape(source, "collection title start layout themes items header detail pages" + (related ? " related" : ""), "app");
  const { title, start, items, themes, layout } = source;
  validateAppearance(layout, themes);
  validateItems(items, source.collection);
  const { pages, selection } = expand(source, items, query);
  validatePages({ title, start, pages }, false, starters);
  // Validate both branches even if the supplied collection is empty.
  const probe = Object.fromEntries(Object.keys(source.collection.columns).map(key => [key, "sample"]));
  if (related) {
    // Even a populated collection may have no children. Exercise every
    // relation and every empty fallback independently of the current filter.
    const depth = Math.max(...source.related.map(item => item.params.length));
    for (let level = 0; level <= depth; level++)
      validatePages({title,start,pages:expand(source,[probe],{},level).pages}, false, starters);
  }
  validatePages({ title, start, pages: expand(source, items.length || related ? [] : [probe], {}).pages }, false, starters);
  const artwork = Object.fromEntries(Object.entries(themes).map(([key, palette]) =>
    [key, panorama(palette, key === "night")]));
  return { title, start, layout, themes, artwork, pages, selection };
}
