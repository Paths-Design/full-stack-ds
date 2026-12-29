import { describe, expect, it } from "vitest";
import ts from "typescript";
import { corpusIR } from "./frameworks/corpus-fixtures.js";
import { generateAngularComponentSource } from "./frameworks/angular/component-source.js";
import { entryAlignmentSource, hasDelayedEntry } from "./entry-alignment.js";

describe("root visibility entry", () => {
  it("aligns the queried Angular root during local view detection", () => {
    const indicator = { ...corpusIR("Spinner"), name: "DelayedIndicator" };
    const source = generateAngularComponentSource(indicator);
    expect(source).toContain("#entryRoot");
    expect(source).toMatch(/@ViewChild\("entryRoot"\) private set entryRoot\([^)]+\) \{\s+fsdsAlignEntry\(root\?\.nativeElement \?\? null\);/);
    expect(source).not.toContain("afterNextRender");
    expect(generateAngularComponentSource(corpusIR("Divider"))).not.toContain("#entryRoot");
  });

  it("requires a hidden entry and a delayed visibility transition on the same root", () => {
    const ir = corpusIR("Spinner");
    expect(hasDelayedEntry(ir)).toBe(true);
    expect(hasDelayedEntry({ ...ir, name: "RenamedIndicator" })).toBe(true);
    expect(hasDelayedEntry(corpusIR("Accordion"))).toBe(false);
    for (const node of [
      { ifProp: "open" }, { tag: "li" }, { componentRef: "Indicator" },
      { keyboardAnchor: true }, { focusContainer: true },
    ]) expect(hasDelayedEntry({ ...ir, dom: { ...ir.dom!, ...node } })).toBe(false);
    expect(entryAlignmentSource(corpusIR("Button"))).toBe("");
    const entry = ir.cssBlocks.find(block => block.startingStyle)!;
    const root = ir.cssBlocks.find(block => block.declarations["transition-delay"] !== undefined)!;
    entry.selector += " .descendant";
    expect(hasDelayedEntry(ir)).toBe(false);
    entry.selector = root.selector;
    root.declarations["transition-property"] = "opacity";
    expect(hasDelayedEntry(ir)).toBe(false);
    root.declarations["transition-property"] = "visibility";
    delete root.declarations["transition-delay"];
    expect(hasDelayedEntry(ir)).toBe(false);
  });

  it("aligns only a pending, delayed visibility transition to the element's own clock", () => {
    const code = ts.transpileModule(entryAlignmentSource(corpusIR("Spinner")), {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const align = new Function(code + "\nreturn fsdsAlignEntry")() as (root: unknown) => void;
    const timeline = {};
    const transition = {
      timeline, transitionProperty: "visibility", pending: true, playState: "running",
      startTime: null as number | null, effect: { getTiming: () => ({ delay: 1100 }) },
    };
    const excluded = [
      { ...transition, timeline: {} },
      { ...transition, pending: false },
      { ...transition, transitionProperty: "opacity" },
      { ...transition, playState: "paused" },
      { ...transition, effect: { getTiming: () => ({ delay: 0 }) } },
      { ...transition, effect: { getTiming: () => ({ delay: -10 }) } },
    ];
    let now = 491;
    const root = {
      isConnected: true, ownerDocument: { timeline, defaultView: { performance: { now: () => now } } },
      getAnimations: () => [transition, ...excluded],
    };
    align(null);
    align({ ...root, isConnected: false });
    align({ ...root, ownerDocument: { defaultView: null } });
    align({ ...root, getAnimations: undefined });
    expect(transition.startTime).toBeNull();
    align(root);
    expect(transition.startTime).toBe(491);
    now += 70;
    align(root);
    expect(transition.startTime).toBe(491);
    expect(excluded.map(x => x.startTime)).toEqual([null, null, null, null, null, null]);
    expect(transition.effect.getTiming().delay).toBe(1100);
  });
});
