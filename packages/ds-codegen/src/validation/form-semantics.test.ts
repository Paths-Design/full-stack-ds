import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ComponentContract } from "../contract.js";
import { validateContractSemantics } from "./semantic.js";

function contract(): ComponentContract {
  return {
    name: "FormExample", layer: "compound", anatomy: { parts: ["root"] },
    props: { designed: { members: [
      { name: "name", type: "string", description: "Submission key" },
      { name: "value", type: "string", description: "Controlled value" },
      { name: "onChange", type: "(v: string) => void", description: "Value update" },
      { name: "required", type: "boolean", description: "Native validity" },
      { name: "form", type: "string", description: "External owner" },
      { name: "invalid", type: "boolean", description: "Invalid state" },
      { name: "error", type: "string", description: "Error message" },
    ] } },
    channels: { value: { value: "value", onChange: "onChange" } },
    form: { participates: true, name: { prop: "name" },
      serialization: { valueType: "string", valueSource: "channel:value" } },
  } as ComponentContract;
}

const issues = (c: ComponentContract) => validateContractSemantics(c).filter(i => i.pointer.startsWith("/form/"));

describe("native submission contract semantics", () => {
  it.each(["channel:value", "prop:value", "static:on", "static:"])("admits resolved source %s", source => {
    const c = contract(); c.form!.serialization!.valueSource = source;
    expect(issues(c)).toEqual([]);
  });

  it.each(["name", "formProp", "required"] as const)("rejects dangling %s prop", key => {
    const c = contract(); c.form![key] = { prop: "missing" };
    expect(issues(c)).toEqual([{ pointer: `/form/${key}/prop`, message: 'references undeclared prop "missing"' }]);
  });

  it.each(["invalidProp", "errorMessageProp"] as const)("rejects dangling validity %s", key => {
    const c = contract(); c.form!.validity = { [key]: "missing" };
    expect(issues(c)).toEqual([{ pointer: `/form/validity/${key}`, message: 'references undeclared prop "missing"' }]);
  });

  it.each(["prop:missing", "channel:missing", "channel:value.member", "value", ""])("rejects unresolved source %s", source => {
    const c = contract(); c.form!.serialization!.valueSource = source;
    expect(issues(c)).toHaveLength(1);
    expect(issues(c)[0]!.pointer).toBe("/form/serialization/valueSource");
  });

  it("requires a declared submission key and serialization", () => {
    const c = contract(); delete c.form!.name; delete c.form!.serialization;
    expect(issues(c).map(i => i.pointer)).toEqual(["/form/name", "/form/serialization"]);
  });

  it("admits resolved form ownership, required and validity props", () => {
    const c = contract(); c.form!.formProp = { prop: "form" }; c.form!.required = { prop: "required" };
    c.form!.validity = { invalidProp: "invalid", errorMessageProp: "error" };
    expect(issues(c)).toEqual([]);
  });

  it("admits explicitly nonparticipating controls", () => {
    const c = contract(); c.form = { participates: false };
    expect(issues(c)).toEqual([]);
  });

  it("rejects submission metadata on nonparticipating controls", () => {
    const c = contract(); c.form!.participates = false;
    c.form!.formProp = { prop: "form" }; c.form!.required = { prop: "required" };
    expect(issues(c).map(i => i.pointer)).toEqual(["/form/name", "/form/formProp", "/form/required", "/form/serialization"]);
  });

  it("validates native form metadata throughout the real corpus", () => {
    const root = path.resolve("packages/ds-contracts/components");
    const files = fs.readdirSync(root).map(n => path.join(root, n, `${n}.contract.json`)).filter(p => fs.existsSync(p));
    expect(files.length).toBeGreaterThan(0);
    const participating: string[] = [];
    for (const file of files) {
      const c = JSON.parse(fs.readFileSync(file, "utf8")) as ComponentContract;
      expect(issues(c), c.name).toEqual([]);
      if (c.form?.participates) participating.push(c.name);
    }
    expect(participating).toContain("RadioGroup");
    expect(participating).toContain("Calendar");
    expect(participating).toContain("OTP");
  });
});
