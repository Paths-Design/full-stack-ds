import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildComponentIR, withDefaultIcons } from "./ir.js";
import { validateContractIconRefs } from "./validation/icon-refs.js";

function example() {
  const contract = JSON.parse(readFileSync(
    resolve(__dirname, "../../ds-contracts/components/Badge/Badge.contract.json"), "utf8",
  ));
  contract.name = "LabelMarker";
  const icon = contract.anatomy.dom.children[0];
  return { contract, icon };
}

describe("decorative node defaults", () => {
  it("resolves the default's name and size as component properties before template expansion", () => {
    const { contract } = example();
    const target = JSON.parse(readFileSync(
      resolve(__dirname, "../../ds-contracts/components/Icon/Icon.contract.json"), "utf8",
    ));
    const allContracts = new Map([["Icon", target]]);
    const ir = buildComponentIR(contract, { allContracts });
    const projected = withDefaultIcons(ir);
    expect(projected.dom?.children[1]?.children[0]?.componentInstance).toMatchObject({
      ref: "Icon",
      attrs: [
        { kind: "prop", targetProp: "name", value: "star" },
        { kind: "prop", targetProp: "size", value: "sm" },
      ],
    });
    expect(ir.dom?.children[0]?.children).toEqual([]);
    target.props.designed.members = target.props.designed.members.filter((p: { name: string }) => p.name !== "size");
    expect(() => buildComponentIR(contract, { allContracts })).toThrow(/binds "size"/);
  });

  it("derives the optional glyph and its controls without relying on the component name", () => {
    const { contract } = example();
    expect(buildComponentIR(contract).dom?.children[0]).toMatchObject({
      ifProp: "icon",
      defaultIcon: { name: "star", size: "sm", variantProp: "variant", variant: "status", enabledProp: "showStatusIcon" },
    });
  });

  it.each([
    { enabledProp: "unknown" }, { enabledProp: "size" },
    { variantProp: "showStatusIcon" }, { variant: "unknown" },
  ])("rejects dangling or mistyped conditions %o", mutation => {
    const { contract, icon } = example();
    icon.defaultIcon = { ...icon.defaultIcon, ...mutation };
    expect(() => buildComponentIR(contract)).toThrow(/defaultIcon/);
  });

  it.each([
    { if: "!icon" }, { if: "size", content: "prop:size" },
    { attrs: { "aria-hidden": "false" } }, { content: "prop:intent" },
  ])("requires direct matching decorative node content %o", mutation => {
    const { contract, icon } = example();
    Object.assign(icon, mutation);
    expect(() => buildComponentIR(contract)).toThrow(/defaultIcon/);
  });

  it("rejects an unknown default in the canonical glyph catalog", () => {
    const { contract, icon } = example();
    const ctx = { allContracts: new Map() };
    expect(validateContractIconRefs(contract, ctx)).toEqual([]);
    icon.defaultIcon = { ...icon.defaultIcon, name: "definitely-absent-star" };
    expect(validateContractIconRefs(contract, ctx)).toEqual([
      expect.objectContaining({ pointer: "/anatomy/dom/children/0/defaultIcon/name" }),
    ]);
  });
});
