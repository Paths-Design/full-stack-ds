import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import type { ComponentContract } from "../../contract.js";
import { buildComponentIR } from "../../ir.js";
import { externalLabelProjection } from "./label-association.js";

function root() {
  const contract = JSON.parse(readFileSync("packages/ds-contracts/components/Label/Label.contract.json", "utf8")) as ComponentContract;
  return buildComponentIR(contract).dom!;
}

describe("Lit external label projections", () => {
  it("projects only the label control and owner bindings while retaining the slot and styling part", () => {
    const original = root();
    const label = externalLabelProjection(original, binding =>
      binding === original.bindings.htmlFor ? "this.target" : "this.owner");
    expect(label?.surface).toEqual({ ...original, tag: "span", bindings: {} });
    expect(label?.methods.join("\n")).toContain("const target = this.target;");
    expect(label?.methods.join("\n")).toContain("const owner = this.owner;");
    expect(original.tag).toBe("label");
    expect(externalLabelProjection({ ...original, tag: "div" }, () => null)).toBeUndefined();
    expect(externalLabelProjection({ ...original, bindings: {} }, () => null)).toBeUndefined();
  });

  it("fails before silently dropping authored attributes, body structure or unresolved bindings", () => {
    const original = root();
    expect(() => externalLabelProjection({ ...original, attrs: { title: "عنوان" } }, () => "this.id")).toThrow(/unadorned/);
    expect(() => externalLabelProjection({ ...original, children: [] }, () => "this.id")).toThrow(/unadorned/);
    expect(() => externalLabelProjection(original, () => null)).toThrow(/Unresolved/);
    expect(() => externalLabelProjection(original, binding =>
      binding === original.bindings.htmlFor ? "this.target" : null)).toThrow(/Unresolved/);
  });
});
