import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validate } from "./validate.mjs";

const source = JSON.parse(readFileSync(new URL("./app.json", import.meta.url)));
test("accept the app and arbitrary page order", () => {
  validate(source);
  validate({ ...source, pages: [...source.pages].reverse() });
});

function reject(reason, edit, diagnostic) {
  test(reason, () => {
    const app = structuredClone(source);
    const children = name => app.pages.find(page => page.name === name).tree["fsds.Stack"].props.children;
    const field = name => children(name).find(node => node["fsds.Field"])["fsds.Field"];
    const button = children("home").at(-1)["fsds.Stack"].props.children[0]["fsds.Button"];
    edit({ app, children, field, button });
    assert.throws(() => validate(app), diagnostic);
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
