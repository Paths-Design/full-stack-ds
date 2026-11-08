import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import type { ComponentContract } from "../../contract.js";
import { buildComponentIR } from "../../ir.js";
import { generateReactNativeComponentSource } from "./component-source.js";
import { generateReactNativeTest } from "./tests.js";

const select = JSON.parse(
  readFileSync(resolve(__dirname, "../../../../ds-contracts/components/Select/Select.contract.json"), "utf8"),
) as ComponentContract;

function contract(name: string): ComponentContract {
  return JSON.parse(readFileSync(resolve(__dirname, `../../../../ds-contracts/components/${name}/${name}.contract.json`), "utf8")) as ComponentContract;
}

function rootNode(authored: ComponentContract) {
  if (!authored.anatomy || Array.isArray(authored.anatomy) || !authored.anatomy.dom) throw new Error("Fixture requires an authored DOM tree");
  return authored.anatomy.dom;
}

/** Execute emitted host props to check lowering; native consumption is separate. */
function hostProp(source: string, name: string, values: Record<string, unknown>): unknown {
  const file = ts.createSourceFile("fixture.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let attribute: ts.JsxAttribute | undefined;
  const walk = (node: ts.Node): void => {
    if (attribute) return;
    if (ts.isJsxAttribute(node) && node.name.getText(file) === name) attribute = node;
    ts.forEachChild(node, walk);
  };
  walk(file);
  if (!attribute?.initializer) throw new Error(`Missing generated ${name}`);
  if (ts.isStringLiteral(attribute.initializer)) return attribute.initializer.text;
  if (!ts.isJsxExpression(attribute.initializer) || !attribute.initializer.expression) throw new Error(`Invalid generated ${name}`);
  const expression = attribute.initializer.expression.getText(file);
  const code = ts.transpile(`const result = (${expression});`, { target: ts.ScriptTarget.ES2022 });
  return new Function(...Object.keys(values), `${code}\nreturn result;`)(...Object.values(values));
}

describe("React Native bound role and optional state semantics", () => {
  it("maps informative and decorative roles without a cast of web vocabulary", () => {
    const renamed = JSON.stringify(contract("Icon")).replaceAll("Icon", "SignalGlyph").replaceAll("decorative", "ornamental");
    const generated = generateReactNativeComponentSource(buildComponentIR(JSON.parse(renamed) as ComponentContract)).componentFile;
    expect(hostProp(generated, "accessibilityRole", { ornamental: false })).toBe("image");
    expect(hostProp(generated, "accessibilityRole", { ornamental: true })).toBe("none");
    expect(generated).not.toContain("as AccessibilityRole");
  });

  it("converts static and conditional image roles to the same native value", () => {
    const authored = contract("Icon");
    const root = rootNode(authored);
    root.attrs = { ...root.attrs, role: "img" };
    delete root.bindings!.role;
    const staticSource = generateReactNativeComponentSource(buildComponentIR(authored)).componentFile;
    const boundSource = generateReactNativeComponentSource(buildComponentIR(contract("Icon"))).componentFile;
    expect(hostProp(staticSource, "accessibilityRole", {})).toBe("image");
    expect(hostProp(boundSource, "accessibilityRole", { decorative: false })).toBe(hostProp(staticSource, "accessibilityRole", {}));
  });

  it("checks dynamic role props against the native vocabulary", () => {
    const authored = contract("Icon");
    authored.props!.designed!.members!.push({ name: "semanticRole", propType: { kind: "string" } });
    rootNode(authored).bindings!.role = "prop:semanticRole";
    const generated = generateReactNativeComponentSource(buildComponentIR(authored)).componentFile;
    for (const [semanticRole, expected] of [["img", "image"], ["presentation", "none"], ["button", "button"], ["unsupported", undefined], ["toString", undefined], [undefined, undefined]]) {
      expect(hostProp(generated, "accessibilityRole", { semanticRole })).toBe(expected);
    }
  });

  it.each(["role", "pressedValue", "nativeRole"])("does not capture a pressed binding named %s in the dynamic role wrapper", pressedProp => {
    const authored = JSON.parse(JSON.stringify(contract("Button")).replaceAll("ariaPressed", pressedProp)) as ComponentContract;
    authored.props!.designed!.members!.push({ name: "semanticRole", propType: { kind: "string" } });
    rootNode(authored).bindings!.role = "prop:semanticRole";
    const generated = generateReactNativeComponentSource(buildComponentIR(authored)).componentFile;
    for (const value of [undefined, false, true]) {
      const values = { semanticRole: "button", [pressedProp]: value, ariaExpanded: undefined, disabled: false, loading: false };
      expect(hostProp(generated, "accessibilityRole", values)).toBe(value === undefined ? "button" : "togglebutton");
      const state = hostProp(generated, "accessibilityState", values) as Record<string, unknown>;
      expect(Object.hasOwn(state, "checked")).toBe(value !== undefined);
      if (value !== undefined) expect(state.checked).toBe(value);
    }
  });

  it("keeps a renamed action plain when optional toggle and disclosure values are omitted", () => {
    const renamed = JSON.stringify(contract("Button")).replaceAll("Button", "ActionProbe").replaceAll("ariaPressed", "engaged").replaceAll("ariaExpanded", "revealed");
    const generated = generateReactNativeComponentSource(buildComponentIR(JSON.parse(renamed) as ComponentContract)).componentFile;
    const omitted = { engaged: undefined, revealed: undefined, disabled: false, loading: false };
    expect(hostProp(generated, "accessibilityRole", omitted)).toBe("button");
    const state = hostProp(generated, "accessibilityState", omitted) as Record<string, unknown>;
    expect(Object.hasOwn(state, "expanded")).toBe(false);
    expect(Object.hasOwn(state, "checked")).toBe(false);
    expect(Object.hasOwn(state, "selected")).toBe(false);
    expect(state.disabled).toBe(false);
  });

  it("preserves explicit false and true pressed values as checked toggle state", () => {
    const generated = generateReactNativeComponentSource(buildComponentIR(contract("Button"))).componentFile;
    for (const pressed of [false, true]) {
      const values = { ariaPressed: pressed, ariaExpanded: false, disabled: false, loading: false };
      expect(hostProp(generated, "accessibilityRole", values)).toBe("togglebutton");
      const state = hostProp(generated, "accessibilityState", values) as Record<string, unknown>;
      expect(state.checked).toBe(pressed);
      expect(state.expanded).toBe(false);
      expect(Object.hasOwn(state, "selected")).toBe(false);
    }
  });

  it("keeps default array identity and predicate defaults consistent with emitted roles", () => {
    const cases = [
      ["eq", "candidate", "candidate", true],
      ["eq", "candidate", "other", false],
      ["eq", "candidateValues", "candidateValues", true],
      ["eq", "candidateValues", "otherValues", false],
      ["contains", "candidateValues", "candidate", true],
      ["contains", "candidateValues", "other", false],
      ["memberOf", "candidate", "candidateValues", true],
      ["memberOf", "other", "candidateValues", false],
      ["memberOf", "candidate", "candidate", true],
      ["memberOf", "other", "candidate", false],
    ] as const;
    for (const [op, left, right, present] of cases) {
      const authored = contract("Button");
      authored.props!.designed!.members!.push(
        { name: "candidate", propType: { kind: "string" }, default: "on" },
        { name: "other", propType: { kind: "string" }, default: "off" },
        { name: "candidateValues", propType: { kind: "array", items: { kind: "string" } }, default: ["on"] },
        { name: "otherValues", propType: { kind: "array", items: { kind: "string" } }, default: ["on"] },
      );
      rootNode(authored).bindings!["aria-pressed"] = `conditional:predicate:${op}(prop:${left}, prop:${right})|literal:true|prop:ariaPressed`;
      const ir = buildComponentIR(authored), generated = generateReactNativeComponentSource(ir).componentFile;
      const values = { candidate: "on", other: "off", candidateValues: ["on"], otherValues: ["on"], ariaPressed: undefined, ariaExpanded: undefined, disabled: false, loading: false };
      const role = present ? "togglebutton" : "button";
      expect(hostProp(generated, "accessibilityRole", values), `${op}(${left}, ${right})`).toBe(role);
      expect(generateReactNativeTest(ir), `${op}(${left}, ${right}) oracle`).toContain(`expect(subject.props.accessibilityRole).toBe("${role}")`);
    }
  });

  it("uses exhaustive value-map terminal output for an omitted optional enum", () => {
    for (const mode of [undefined, "on", "off"]) {
      const authored = contract("Button");
      authored.types = { ...authored.types, ToggleMode: { kind: "union", values: ["on", "off"] } };
      authored.props!.designed!.members!.push({ name: "mode", propType: { kind: "ref", to: "ToggleMode" }, ...(mode === undefined ? {} : { default: mode }) });
      rootNode(authored).bindings!["aria-pressed"] = { kind: "map", source: "prop:mode", values: { on: "true", off: "false" } };
      const ir = buildComponentIR(authored), generated = generateReactNativeComponentSource(ir).componentFile;
      const values = { mode, ariaExpanded: undefined, disabled: false, loading: false };
      expect(hostProp(generated, "accessibilityRole", values)).toBe("togglebutton");
      expect(hostProp(generated, "accessibilityState", values)).toMatchObject({ checked: mode === "on" });
      expect(generateReactNativeTest(ir)).toContain('expect(subject.props.accessibilityRole).toBe("togglebutton")');
    }
  });
});

describe("React Native accessibility roles", () => {
  const generated = generateReactNativeComponentSource(buildComponentIR(select)).componentFile;
  /** The rendered tree: everything from the component's JSX return on. */
  const source = generated.slice(generated.indexOf("return (\n"));
  const trigger = source.slice(source.indexOf("<Pressable"), source.indexOf(">", source.indexOf("accessibilityState", source.indexOf("<Pressable"))));

  // A declared combobox keeps its role: React Native exposes combobox, and
  // dropping the unmapped role left Select's trigger with no role at all.
  it("lowers a declared combobox role on a pressable trigger", () => {
    expect(trigger).toContain('accessibilityRole="combobox"');
    expect(trigger).toContain("accessibilityLabel={triggerLabel}");
    expect(trigger).toContain('expanded: String(open) === "true"');
  });

  it("leaves the combobox state off the wrapper View, so one element carries it", () => {
    const wrapper = source.slice(source.indexOf("<View"), source.indexOf("<Pressable"));
    expect(wrapper).not.toContain("expanded");
    expect(wrapper).not.toContain("triggerLabel");
    expect((source.match(/accessibilityRole="combobox"/g) ?? []).length).toBe(1);
  });
});
