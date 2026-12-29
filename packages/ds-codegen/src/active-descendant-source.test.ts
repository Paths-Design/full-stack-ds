// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";
import { activeDescendantBody } from "./active-descendant-source.js";
import { buildComponentIR } from "./ir.js";

const contract = JSON.parse(readFileSync(resolve(__dirname, "../../ds-contracts/components/Command/Command.contract.json"), "utf8"));
const ir = buildComponentIR(contract);
const body = activeDescendantBody(ir, ir.keyboardActions).join("\n");
function fixture(id: string) {
  const host = document.createElement("section");
  host.innerHTML = `<input aria-controls="${id}"><div id="${id}"><div class="command__item" role="option">one</div><div class="command__item" role="option" aria-disabled="true">disabled</div><div class="command__item" role="option">two</div></div>`;
  document.body.append(host);
  const input = host.querySelector("input")!;
  const items = Array.from(host.querySelectorAll<HTMLElement>(".command__item"));
  items.forEach(item => item.getClientRects = () => [{ x: 0 }] as unknown as DOMRectList);
  const run = new Function("event", ts.transpileModule(body, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText);
  const key = (key: string, isComposing = false) => run({ currentTarget: input, key, isComposing, preventDefault() {} });
  return { host, input, items, key };
}
it("isolates cursors, skips disabled options, preserves native focus and activates only the current item", () => {
  const a = fixture("a"), b = fixture("b");
  a.input.focus();
  a.key("ArrowDown");
  expect(a.input.getAttribute("aria-activedescendant")).toBe(a.items[0].id);
  expect(b.input.hasAttribute("aria-activedescendant")).toBe(false);
  expect(document.activeElement).toBe(a.input);
  a.key("ArrowDown");
  expect(a.input.getAttribute("aria-activedescendant")).toBe(a.items[2].id);
  let clicks = 0;
  a.items[2].addEventListener("click", () => clicks++);
  a.key("Enter");
  expect(clicks).toBe(1);
  a.key("ArrowDown", true);
  expect(a.input.getAttribute("aria-activedescendant")).toBe(a.items[2].id);
  a.items.forEach(item => item.remove());
  a.key("Enter");
  expect(a.input.hasAttribute("aria-activedescendant")).toBe(false);
  expect(clicks).toBe(1);
  a.host.remove(); b.host.remove();
});

it("clears an unavailable active option before another key is pressed", async () => {
  const view = fixture("updates");
  view.key("ArrowDown");
  expect(view.input.getAttribute("aria-activedescendant")).toBe(view.items[0].id);
  view.items[0].setAttribute("aria-disabled", "true");
  await Promise.resolve();
  expect(view.input.hasAttribute("aria-activedescendant")).toBe(false);
  view.key("ArrowDown");
  expect(view.input.getAttribute("aria-activedescendant")).toBe(view.items[2].id);
  view.items[2].remove();
  await Promise.resolve();
  expect(view.input.hasAttribute("aria-activedescendant")).toBe(false);
  view.host.remove();
});

it("prefers a reflected element over unnamed siblings when the serialized ARIA reference is empty", () => {
  const view = fixture("reflection");
  const clicks: string[] = [];
  try {
    view.items.forEach(item => item.addEventListener("click", () => clicks.push(item.textContent!)));
    view.items[2].id = "reflected";
    view.input.setAttribute("aria-activedescendant", "");
    Object.defineProperty(view.input, "ariaActiveDescendantElement", {value: view.items[2], configurable: true});
    view.key("Enter");
    expect(clicks).toEqual(["two"]);
    Object.defineProperty(view.input, "ariaActiveDescendantElement", {value: null});
    view.key("Enter");
    expect(clicks).toEqual(["two"]);
  } finally {
    view.host.remove();
  }
});

it.each(["hidden", "collapse"])("drops an active option with CSS visibility %s despite its layout box", async visibility => {
  const view = fixture("visibility-" + visibility);
  const item = view.items[0]!;
  let clicks = 0;
  item.addEventListener("click", () => clicks++);
  view.key("Home");
  expect(view.input.getAttribute("aria-activedescendant")).toBe(item.id);
  item.style.visibility = visibility;
  await Promise.resolve();
  expect(item.getClientRects().length).toBe(1);
  expect(view.input.hasAttribute("aria-activedescendant")).toBe(false);
  view.key("Enter");
  expect(clicks).toBe(0);
  view.key("Home");
  expect(view.input.getAttribute("aria-activedescendant")).toBe(view.items[2]!.id);
  item.style.visibility = "visible";
  view.key("Home");
  view.key("Enter");
  expect(clicks).toBe(1);
  view.host.remove();
});
