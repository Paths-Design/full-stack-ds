import { projectComponent } from "./frameworks/unity/uss.js";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildComponentIR } from "./ir.js";
import { generateReactNativeComponentSource } from "./frameworks/react-native/component-source.js";
import { createGodotEmitter } from "./frameworks/godot/factory.js";
import { classifyLeaves, loadBoundary, validateBoundary } from "./frameworks/godot/boundary.js";
import { createUnityEmitter } from "./frameworks/unity/factory.js";
import { classifyContract, loadContractWithSidecars } from "./frameworks/unity/boundary.js";

const repo = resolve(__dirname, "../../..");
const contract = loadContractWithSidecars(repo, "Progress");
const options = { componentsRoot: "", contractsRoot: resolve(repo, "packages/ds-contracts") };
const expression = "format:formatValue(prop:value,literal:100)";

describe("numeric content projection across native emitters", () => {
  it("keeps component-scoped dimension definitions and their variant values in USS", () => {
    const input = buildComponentIR(contract);
    const sheet = projectComponent(input);
    const sizes = classifyContract(contract).filter(entry =>
      /\/--fsds-[^/]+-(diameter|thickness)\//.test(entry.keyed)
    );
    expect(sizes).toHaveLength(16);
    const reads = sheet.rules.flatMap(rule => rule.declarations.map(([,value]) => value));
    for (const [selector, thickness, diameter] of [
      [".progress", "8px", "40px"], [".progress.progress--sm", "4px", "24px"],
      [".progress.progress--md", "8px", "40px"], [".progress.progress--lg", "12px", "64px"],
    ] as const) {
      const definitions = sheet.rules.filter(rule => rule.selector === selector).flatMap(rule => rule.declarations);
      expect(definitions, selector).toContainEqual(["--fsds-progress-thickness", thickness]);
      expect(definitions, selector).toContainEqual(["--fsds-progress-diameter", diameter]);
    }
    for (const key of ["thickness", "diameter"]) expect(reads).toContain("var(--fsds-progress-" + key + ")");
    for (const entry of sizes) {
      expect(entry, entry.keyed).toMatchObject({ disposition: "lowered", catchAll: false });
    }
  });

  it("withholds foreign variables and non-scalar custom property values", () => {
    const input = structuredClone(contract);
    Object.assign(input.styles!.root!, {
      "--fsds-unrelated-thickness": {literal: "1px", platforms: ["web"]},
      "--fsds-progress-motion": {literal: "calc(2px + 1em)", platforms: ["web"]},
    });
    const sheet = projectComponent(buildComponentIR(input));
    expect(sheet.unsupported).toContainEqual(expect.objectContaining({ property: "--fsds-unrelated-thickness", reason: "uss-property" }));
    expect(sheet.unsupported).toContainEqual(expect.objectContaining({ property: "--fsds-progress-motion", reason: "uss-scalar" }));
  });

  it("records unsupported masks and custom dimensions without claiming a native paint", () => {
    const leaves = classifyLeaves(contract);
    for (const [suffix, rule] of [
      ["mask-image/literal", "styles-mask-image"],
      ["-diameter/literal", "styles-custom-dimensions"],
      ["-thickness/literal", "styles-custom-dimensions"],
    ] as const) {
      const family = leaves.filter(entry => entry.source === "styles" && entry.pointer.endsWith(suffix));
      expect(family.length, suffix).toBeGreaterThan(0);
      for (const entry of family) expect(entry).toMatchObject({ disposition: "refused", rule });
    }
  });

  it("limits a Godot format rule to the formatted leaf and rejects empty guards", () => {
    const mixed = JSON.parse(JSON.stringify(contract));
    mixed.anatomy.dom.children.push({ tag: "span", content: "prop:label" });
    const siblings = classifyLeaves(mixed).filter(entry => entry.pointer.endsWith("/content"));
    expect(siblings.filter(entry => entry.rule === "anatomy-formatted-numeric-content")
      .map(entry => entry.value)).toEqual([expression]);
    expect(siblings.some(entry => entry.value === "prop:label")).toBe(true);
    for (const invalid of ["", " ", 42, null]) {
      const boundary = JSON.parse(JSON.stringify(loadBoundary()));
      boundary.rules[0].valuePrefix = invalid;
      expect(() => validateBoundary(boundary)).toThrow(/valuePrefix/);
    }
  });

  it("invokes the React Native formatter only with a numeric source", () => {
    const source = generateReactNativeComponentSource(buildComponentIR(contract)).componentFile;
    expect(source).toContain("formatValue(value, 100)");
    expect(source).not.toContain("children?: ReactNode");
    expect(source).toContain("value == null ? ''");
    expect(source).not.toMatch(/>\s*\{formatValue\}\s*</);
  });

  it("distinguishes opacity repetition from an emitted Unity rotation controller", () => {
    for (const name of ["Progress", "Skeleton", "Spinner"]) {
      const input = loadContractWithSidecars(repo, name);
      const motion = classifyContract(input).filter(entry => entry.keyed.startsWith("/motion/loops/"));
      expect(motion.length, name).toBeGreaterThan(0);
      const code = createUnityEmitter().emitComponent(buildComponentIR(input), options)[0]!.contents;
      const rotates = code.includes("MotionLoopControl.Attach");
      expect(rotates).toBe(name === "Spinner");
      for (const entry of motion) {
        expect(entry.disposition === "lowered", entry.keyed).toBe(rotates);
        expect(entry.catchAll).not.toBe(true);
      }
    }
    const label = classifyContract(contract).find(entry => entry.keyed.endsWith("/plain:label/name"));
    expect(label).toMatchObject({ disposition: "pending", rule: "prop-progress-label-pending" });
  });

  it("retains the Unity numeric control without treating a callback as string content", () => {
    const ir = buildComponentIR(contract);
    ir.name = "TaskCompletion";
    const source = createUnityEmitter().emitComponent(ir, options)[0]!.contents;
    expect(source).toContain("ProgressControl.Attach");
    expect(source).toContain("public float Value");
    expect(source).toContain("public bool ShowValue");
    expect(source).not.toContain("FormatValue");
    const leaf = classifyContract(contract).find(entry => entry.pointer.endsWith("/content") && entry.value === expression);
    expect(leaf).toMatchObject({ rule: "anatomy-formatted-numeric-content", disposition: "pending" });
    expect(leaf?.catchAll).not.toBe(true);
  });

  it("preserves the full binding in the Godot omission receipt", () => {
    const files = createGodotEmitter().emitComponent(buildComponentIR(contract), options);
    const receipt = files.find(file => file.relativePath.endsWith("/capabilities.json"))!;
    expect(receipt.contents).toContain(expression);
    const parsed = JSON.parse(receipt.contents);
    expect(parsed.excluded ?? parsed.excludedProps).toContain("formatValue");
    const leaf = classifyLeaves(contract).find(entry => entry.pointer.endsWith("/content") && entry.value === expression);
    expect(leaf).toMatchObject({ rule: "anatomy-formatted-numeric-content", disposition: "refused" });
    expect(leaf?.catchAll).not.toBe(true);
  });
});
