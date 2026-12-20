import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ComponentContract } from "./contract.js";
import { buildComponentIR } from "./ir.js";

function fixture() {
  const contract = JSON.parse(readFileSync(
    resolve(__dirname, "../../ds-contracts/components/Image/Image.contract.json"),
    "utf8",
  )) as ComponentContract;
  contract.name = "RenamedMedia";
  if (!contract.anatomy || Array.isArray(contract.anatomy) || !contract.anatomy.dom) {
    throw new Error("Expected an image DOM tree");
  }
  const node = contract.anatomy.dom;
  node.cssVariableBindings = Object.fromEntries(
    Object.entries(node.cssVariableBindings ?? {}).map(([key, value]) =>
      [key.replace("--fsds-image-", "--fsds-renamed-media-"), value]),
  );
  return { contract, node, root: contract.anatomy.details!.root! };
}

describe("image fallback semantics", () => {
  it("derives both string inputs from the renamed contract", () => {
    const { contract } = fixture();
    expect(buildComponentIR(contract).dom).toMatchObject({
      mediaFallback: { sourceProp: "src", fallbackProp: "fallbackSrc" },
    });
  });

  it("uses the authored binding names", () => {
    const { contract, node } = fixture();
    Object.assign(node, { mediaFallback: "prop:objectPosition" });
    expect(buildComponentIR(contract).dom).toMatchObject({
      mediaFallback: { sourceProp: "src", fallbackProp: "objectPosition" },
    });
  });

  it.each([
    ["wrong element", { tag: "video" }],
    ["no source", { bindings: {} }],
    ["non-string source", { bindings: { src: "prop:width" } }],
    ["duplicate source", { mediaFallback: "prop:src" }],
    ["nested source", { mediaFallback: "prop:src.child" }],
    ["missing alternate", { mediaFallback: "prop:absent" }],
    ["non-string alternate", { mediaFallback: "prop:height" }],
    ["competing literal", { attrs: { src: "/other" } }],
    ["competing handler", { events: { error: "prop:alt" } }],
  ] as const)("rejects %s", (_, mutation) => {
    const { contract, node, root } = fixture();
    if ("tag" in mutation) root.tag = mutation.tag;
    Object.assign(node, mutation);
    expect(() => buildComponentIR(contract)).toThrow(/mediaFallback/);
  });
});
