// @vitest-environment jsdom
import ts from "typescript";
import { mediaFallbackHelperSource, needsForwardedSrcSet } from "./media-fallback.js";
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
  it("reserves only a forwarded candidate set on images with a bound source", () => {
    const node = buildComponentIR(fixture().contract).dom!;
    expect(needsForwardedSrcSet(node)).toBe(true);
    expect(needsForwardedSrcSet({ ...node, tag: "video" })).toBe(false);
    expect(needsForwardedSrcSet({ ...node, bindings: {} })).toBe(false);
    for (const key of ["srcset", "srcSet"]) {
      expect(needsForwardedSrcSet({
        ...node, attrs: { ...node.attrs, [key]: "/fixed.svg 1x" },
      })).toBe(false);
      expect(needsForwardedSrcSet({
        ...node, bindings: { ...node.bindings, [key]: node.bindings.src! },
      })).toBe(false);
    }
  });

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

describe("responsive image selection", () => {
  const source = mediaFallbackHelperSource(buildComponentIR(fixture().contract));
  const error = new Function(ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText + ";return fsdsImageError;")() as
    (target: HTMLImageElement, primary: string | undefined, alternate: string) => void;

  it.each(["/original.svg", undefined])("replaces a failed candidate and preserves src %s", primary => {
    const image = document.createElement("img");
    if (primary) image.setAttribute("src", primary);
    image.srcset = "/broken 1x, /large 2x";
    error(image, primary, "/alternate image.svg");
    const alternate = new URL("/alternate image.svg", document.baseURI).href;
    expect(image.srcset).toBe(alternate + " 1x");
    expect(image.getAttribute("src")).toBe(primary ?? null);
    const observer = new MutationObserver(() => {});
    observer.observe(image, { attributes: true });
    error(image, primary, "/alternate image.svg");
    expect(observer.takeRecords()).toEqual([]);
    observer.disconnect();
    image.srcset = "/other 1x";
    error(image, primary, "/replacement.svg");
    expect(image.srcset).toBe(new URL("/replacement.svg", document.baseURI).href + " 1x");
  });

  it("does not request a failing alternate again or overwrite a caller's replacement", () => {
    const image = document.createElement("img");
    image.setAttribute("src", "/manual");
    error(image, "/primary", "/alternate");
    expect(image.getAttribute("src")).toBe("/manual");
    image.setAttribute("src", "/primary");
    error(image, "/primary", "/alternate");
    expect(image.getAttribute("src")).toBe("/alternate");
    const observer = new MutationObserver(() => {});
    observer.observe(image, { attributes: true });
    error(image, "/primary", "/alternate");
    expect(observer.takeRecords()).toEqual([]);
    observer.disconnect();
  });
});
