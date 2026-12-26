import { afterEach, expect, it } from "vitest";
import { html, render } from "lit";
import { LabelElement } from "../Label.js";

afterEach(() => document.body.replaceChildren());

it("uses the same tree for native labels and caller controls", async () => {
  const host = new LabelElement();
  const first = document.createElement("input");
  const second = document.createElement("input");
  first.id = "first";
  second.id = "second";
  const text = document.createTextNode("الحساب");
  host.htmlFor = first.id;
  host.form = "owner";
  host.append(text);
  document.body.append(host, first, second);
  await host.updateComplete;
  const label = host.querySelector("label");
  expect(label?.control).toBe(first);
  expect(label?.getAttribute("form")).toBe("owner");
  expect(label?.firstChild).toBe(text);
  expect(first.labels?.[0]).toBe(label);
  host.htmlFor = second.id;
  host.form = undefined;
  await host.updateComplete;
  expect(label?.control).toBe(second);
  expect(first.labels).toHaveLength(0);
  expect(label?.hasAttribute("form")).toBe(false);
  host.htmlFor = undefined;
  await host.updateComplete;
  expect(label?.control).toBeNull();
  expect(label?.hasAttribute("for")).toBe(false);
});

it("keeps the authored node and text through projection, updates and replacement", async () => {
  const parent = document.createElement("div");
  document.body.append(parent);
  const view = (value: string) => html`<fsds-label .htmlFor=${"name"}>${value}</fsds-label><input id="name">`;
  render(view("الاسم"), parent);
  const host = parent.querySelector<LabelElement>("fsds-label")!;
  await host.updateComplete;
  render(view("اسم آخر"), parent);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(host.querySelector("label")?.textContent).toBe("اسم آخر");
  host.textContent = "تغيير";
  await new Promise(resolve => setTimeout(resolve, 0));
  const emphasis = document.createElement("strong");
  emphasis.textContent = " مطلوب";
  host.append(emphasis);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(host.querySelectorAll("label")).toHaveLength(1);
  expect(host.querySelector("label")?.textContent).toBe("تغيير مطلوب");
  expect(emphasis.parentElement).toBe(host.querySelector("label"));
  expect(host.querySelector("label")?.control).toBe(parent.querySelector("input"));
});
