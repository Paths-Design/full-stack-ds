import { describe, expect, it } from "vitest";
import { allCorpusComponentNames, corpusIR } from "./corpus-fixtures.js";
import { createReactEmitter } from "./react/factory.js";
import { createVueEmitter } from "./vue/factory.js";
import { createSvelteEmitter } from "./svelte/factory.js";
import { createAngularEmitter } from "./angular/factory.js";
import { createLitEmitter } from "./lit/factory.js";

const options = { componentsRoot: "/tmp/fsds-boundary-test/components", contractsRoot: "/tmp/fsds-boundary-test/contracts" };
const targets = [
  ["react", "tsx", createReactEmitter({ stackImportRelative: "../../primitives" })],
  ["vue", "vue", createVueEmitter()],
  ["svelte", "svelte", createSvelteEmitter()],
  ["angular", "component.ts", createAngularEmitter()],
  ["lit", "ts", createLitEmitter()],
] as const;

// A native li is the Angular host. Its physical box and component marker
// must be on that same host even if a projected descendant owns a box too.
function angularItemBox(source: string, prefix: string): boolean {
  const host = /@Component\(\{[^}]*?\bhost:\s*\{([^}]*)\}/.exec(source)?.[1];
  return !!host && host.includes(`"data-fsds-component": "${prefix}"`) &&
    host.includes('"role": "listitem"') && host.includes('"data-fsds-box": ""');
}

describe("component boundary and physical box carriage", () => {
  for (const [target, extension, emitter] of targets) {
    it(`${target} emits a geometry consumer marker for every component root`, () => {
      for (const name of allCorpusComponentNames()) {
        const ir = corpusIR(name);
        const files = emitter.emitComponent(ir, options);
        const root = files.find(file => file.relativePath === `${name}/${name}.${extension}`);
        expect(root, `${target}/${name} root`).toBeDefined();
        if (target === "angular" && ir.dom?.tag === "li") {
          expect(angularItemBox(root!.contents, ir.cssPrefix), `${name} native item host`).toBe(true);
        } else {
          expect(root!.contents, `${target}/${name} physical box`).toContain('data-fsds-box=""');
        }
        expect(root!.contents, `${target}/${name} boundary`).toContain('data-fsds-component');
      }
    });
  }
  it("rejects an Angular item with the physical marker moved to a child", () => {
    const ir = corpusIR("NavTree");
    const source = createAngularEmitter().emitComponent(ir, options)
      .find(file => file.relativePath === "NavTree/NavTree.component.ts")!.contents;
    expect(angularItemBox(source, ir.cssPrefix)).toBe(true);
    const moved = source.replace(', "data-fsds-box": ""', "").replace("<div ", '<div data-fsds-box="" ');
    expect(moved).toContain('<div data-fsds-box=""');
    expect(angularItemBox(moved, ir.cssPrefix)).toBe(false);
  });
  it("the Vue disclosure item does not introduce a second component boundary", () => {
    const files = createVueEmitter().emitComponent(corpusIR("Accordion"), options);
    const item = files.find(file => file.relativePath.endsWith('/AccordionItem.vue'));
    expect(item).toBeDefined();
    expect(item!.contents).not.toContain('data-fsds-component');
    expect(item!.contents).not.toContain('data-fsds-box');
  });
});
