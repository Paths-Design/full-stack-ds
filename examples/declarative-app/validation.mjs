import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { compile } from "./validate.mjs";

const source = JSON.parse(readFileSync(new URL("./app.json", import.meta.url)));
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
