import { describe, expect, it } from "vitest";
import type { ComponentContract } from "../contract.js";
import { buildComponentIR } from "../ir.js";
import { generateVueComponentSource } from "./vue/component-source.js";
import { generateSvelteComponentSource } from "./svelte/component-source.js";
import { generateAngularComponentSource } from "./angular/component-source.js";
import { generateLitComponentSource } from "./lit/component-source.js";

const ir = buildComponentIR({
  name: "ContentFixture", layer: "compound", cssPrefix: "content-fixture",
  anatomy: { parts: ["root", "decoration"], dom: { tag: "div", part: "root", children: [
    {tag: "span", part: "decoration", content: "prop:decoration"},
  ] }},
  props: { styled: { members: [{ name: "decoration", propType: {kind: "node", of: "content"} }] }},
} as ComponentContract);
describe("framework content props", () => {
  it("renders Vue VNodes through a functional component", () => {
    const source = generateVueComponentSource(ir);
    expect(source).toContain("decoration?: import('vue').VNodeChild");
    expect(source).toContain('<FsdsNodeContent :value="props.decoration" />');
    expect(source).not.toContain("{{ props.decoration }}");
  });
  it.each(["textContent", "children"])("lowers Vue %s from its binding when there is no content node", key => {
    const bound = structuredClone(ir);
    const node = bound.dom!.children[0]!;
    delete node.content;
    node.bindings[key] = { kind: "prop", prop: "decoration" };
    expect(generateVueComponentSource(bound)).toContain('<FsdsNodeContent :value="props.decoration" />');
    node.bindings[key] = { kind: "literal", value: "literal label" };
    expect(generateVueComponentSource(bound)).toContain("literal label");
  });

  it("renders Svelte snippets with the render directive", () => {
    const source = generateSvelteComponentSource(ir);
    expect(source).toContain("decoration?: import('svelte').Snippet");
    expect(source).toContain('{#if typeof decoration === "function"}{@render decoration()}{:else}{decoration}{/if}');
  });
  it("projects Angular TemplateRefs and retains scalar content", () => {
    const source = generateAngularComponentSource(ir);
    expect(source).toContain("decoration?: import('@angular/core').TemplateRef<unknown> | string | number");
    expect(source).toContain('*ngTemplateOutlet="contentTemplate(decoration)"');
    expect(source).toContain("NgTemplateOutlet");
    expect(source).toContain('typeof value === "number"');
  });
  it("types Lit templates and DOM nodes without arbitrary objects", () => {
    const source = generateLitComponentSource(ir);
    expect(source).toContain("decoration?: FsdsNodeContent");
    expect(source).toContain("import('lit').TemplateResult | Node");
    expect(source).not.toContain("DirectiveResult");
    expect(source).toContain("Iterable<FsdsNodeContent>");
    expect(source).not.toContain("decoration?: unknown");
    expect(source).toContain("${this.decoration}");
  });
});
