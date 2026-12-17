import { project } from "./collection.mjs";
import { createRuntime } from "./runtime.mjs";
import assert from "node:assert/strict";
import { readSource } from "./routes.mjs";
import { test } from "node:test";
import { compile } from "./validate.mjs";

const source = readSource();
test("accept the app and arbitrary page order", () => {
  compile(source);
  compile({ ...source, pages: [...source.pages].reverse() });
});

function reject(reason, edit, diagnostic) {
  test(reason, () => {
    const app = structuredClone(source);
    const children = name => app.pages.find(page => page.name === name).tree["fsds.Stack"].props.children;
    const field = name => children(name).find(node => node["fsds.Field"])["fsds.Field"];
    const button = children("home").at(-1)["fsds.Stack"].props.children[0]["fsds.Button"];
    edit({ app, children, field, button });
    assert.throws(() => compile(app), diagnostic);
  });
}

reject("reject duplicate pages", ({ app }) => app.pages.push(app.pages[0]), /duplicate page/);
reject("reject inaccessible pages", ({ app }) => {
  app.pages.push({ ...app.pages[0], name: "orphan" });
}, /unreachable page/);
reject("reject path names", ({ app }) => { app.pages[1].name = "../other"; }, /page identifier/);
reject("reject dangling navigation", ({ button }) => { button.goto = "missing"; }, /unknown destination/);
reject("reject target callbacks", ({ button }) => { button.props.onClick = "fn"; }, /fsds.Button/);
reject("reject missing controls", ({ field }) => { delete field("route").slots.control; }, /fsds.Field/);
reject("reject mismatched names", ({ field }) => {
  field("route").slots.control["fsds.Input"].props.name = "other";
}, /fsds.Input/);
reject("reject conflicting state types", ({ field }) => {
  const first = field("review");
  first.slots.control = { "fsds.Switch": { props: { name: first.props.name, defaultChecked: false } } };
}, /fsds.Switch/);
reject("reject unsupported components", ({ children }) => {
  children("home").push({ "fsds.Unknown": {} });
}, /unsupported/);
reject("reject multi-ref nodes", ({ children }) => {
  children("home")[0]["fsds.Divider"] = {};
}, /home.fsds.Stack/);

test("compile ordered rows, unique destinations and literal values without reinterpreting data", () => {
  const items = ["a", "b"].map(id => ({
    ...source.items[0], id, name: "Rock & Fir", description: id + " {{name}} </script>",
  }));
  const { pages } = compile({ ...source, items });
  const home = JSON.stringify(pages.find(page => page.name === "home"));
  assert(home.indexOf("trail-a") >= 0 && home.indexOf("trail-b") > home.indexOf("trail-a"));
  for (const item of items) {
    const detail = pages.find(page => page.name === "trail-" + item.id);
    assert(JSON.stringify(detail.tree).includes(item.description));
    assert(JSON.stringify(detail.tree).includes('"set":{"route":"Rock & Fir"}'));
  }
});

test("empty collection has no detail routes and offers manual planning", () => {
  const { pages } = compile({ ...source, items: [] });
  assert.deepEqual(pages.map(page => page.name), source.pages.map(page => page.name));
  assert.match(JSON.stringify(pages[0]), /No hikes yet/);
});

reject("duplicate identity", ({ app }) => app.items.push(app.items[0]), /duplicate record id/);
reject("sibling path", ({ app }) => { app.items[0].id = "../bad"; }, /invalid record id/);
reject("missing record field", ({ app }) => { delete app.items[0].gain; }, /record/);
reject("non-string record field", ({ app }) => { app.items[0].name = {}; }, /record value/);
reject("unknown binding in dormant template", ({ app }) => {
  app.items = [];
  app.detail.description = "{{other}}";
}, /unknown binding/);
reject("untrusted palette value", ({ app }) => { app.themes.day.sky = "url(x)"; }, /invalid color/);
reject("invalid geometry", ({ app }) => { app.layout.gap = -1; }, /invalid dimension/);
reject("unknown assignment", ({ button }) => { button.set = { ghost: "test" }; }, /unknown text field/);


test("sort mixed distances numerically, preserving ties and placing unknown units last", () => {
  const items = ["unknown", "10 mi", "2 mi", "3 km", "2 mi"].map((distance, i) => ({
    ...source.items[0], id: String(i), distance,
  }));
  const { rows } = project(source.collection, items, { sort: "distance" });
  assert.deepEqual(rows.map(row => row.id), ["3", "2", "4", "1", "0"]);
  assert.equal(items[0].distance, "unknown");
});

test("a filter changes the list, its detail routes and aggregate scope together", () => {
  const dispatch = createRuntime(JSON.stringify(source));
  const filtered = dispatch("filter");
  assert.deepEqual(filtered.pages.filter(p => p.name.startsWith("trail-")).map(p => p.name), ["trail-fern"]);
  assert.match(JSON.stringify(filtered.pages[0]), /1 of 3 hikes {2}· {2}Areas: 1/);
  assert.equal(dispatch("sort").selection.sort, "name");
  const changed = dispatch("replace", JSON.stringify([source.items[1]]));
  assert.equal(changed.selection.filter, null);
  assert.equal(changed.selection.sort, "name");
  assert.equal(dispatch("reset").pages.length, source.pages.length + source.items.length);
});

test("invalid replacements are atomic even when bad data would be filtered out", () => {
  const dispatch = createRuntime(JSON.stringify(source));
  const original = dispatch("filter");
  const bad = structuredClone(source);
  bad.items[1].description = "";
  for (const input of ["{", JSON.stringify(bad), JSON.stringify([source.items[0], source.items[0]])]) {
    assert.throws(() => dispatch("replace", input));
    assert.equal(dispatch("read"), original);
  }
  assert.equal(dispatch("filter").selection.filter, "Moderate");
});

test("rule replacement reprojects the source and clears obsolete selections", () => {
  const dispatch = createRuntime(JSON.stringify(source));
  dispatch("filter");
  const collection = structuredClone(source.collection);
  collection.filter.field = "area";
  collection.sort = [{ field: "area", label: "Region" }];
  collection.derived.areas = { distinct: "level" };
  const changed = dispatch("replace", JSON.stringify({ items: source.items, collection }));
  assert.deepEqual(changed.selection, { filter: null, field: "area", sort: "area" });
  assert.equal(dispatch("filter").selection.filter, source.items[0].area);
});

reject("no source expressions in derived state", ({ app }) => { app.collection.derived.total = "eval()"; }, /collection rule/);
reject("no property paths", ({ app }) => { app.collection.filter.field = "item.constructor"; }, /Invalid filter/);
reject("no duplicate sort fields", ({ app }) => { app.collection.sort.push(app.collection.sort[0]); }, /Invalid sort/);
reject("no missing summary binding", ({ app }) => { delete app.collection.derived.shown; }, /unknown binding/);

test("offline shell reload retains the currently installed file templates", () => {
  const dispatch = createRuntime(JSON.stringify(source));
  const { pages: _pages, detail, ...shell } = structuredClone(source);
  shell.items[0].name = "New trail";
  const updated = dispatch("replace", JSON.stringify(shell));
  assert.match(JSON.stringify(updated.pages[0]), /New trail/);
  assert.match(JSON.stringify(updated.pages.find(page => page.name === "trail-fern")), /New trail/);
  assert.throws(() => dispatch("replace", JSON.stringify({ ...shell, detail })));
  assert.equal(dispatch("read"), updated);
});
