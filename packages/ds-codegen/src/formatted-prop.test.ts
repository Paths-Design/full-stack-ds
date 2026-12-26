import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ComponentContract } from "./contract.js";
import { buildComponentIR, parseBindingExpression } from "./ir.js";
import { formattedPropRead } from "./formatted-prop.js";
import { generateReactComponentSource } from "./frameworks/react/component-source.js";
import { generateVueComponentSource } from "./frameworks/vue/component-source.js";

function contract(): ComponentContract {
  const directory = resolve(__dirname, "../../ds-contracts/components/Progress");
  const value = JSON.parse(readFileSync(resolve(directory, "Progress.contract.json"), "utf8"));
  value.tokens = JSON.parse(readFileSync(resolve(directory, "Progress.tokens.json"), "utf8"));
  return value;
}

describe("contract numeric formatting", () => {
  it("calls the consumer formatter with zero and maximum, omits absent values, and preserves numeric fallback", () => {
    const binding = parseBindingExpression("format:renderAmount(prop:amount,literal:100)");
    if (binding.kind !== "prop") throw new Error("expected formatted prop");
    const evaluate = new Function("renderAmount", "amount", `return ${formattedPropRead(binding, "renderAmount", name => name)}`);
    const calls: number[][] = [];
    const format = (value: number, maximum: number) => { calls.push([value, maximum]); return `قيمة ${value}`; };
    expect(evaluate(format, 0)).toBe("قيمة 0");
    expect(evaluate(format, 50)).toBe("قيمة 50");
    expect(evaluate(format, undefined)).toBe("");
    expect(calls).toEqual([[0, 100], [50, 100]]);
    expect(evaluate(undefined, 0)).toBe("0");
  });
  it.each(["format:x(prop:v,literal:0)", "format:x(prop:v,literal:Infinity)", "format:x(prop:v+1,literal:100)", "format:x(prop:v,literal:100);alert(1)"])("refuses malformed binding %s", expression => {
    expect(() => parseBindingExpression(expression)).toThrow("FORMAT_BINDING_INVALID");
  });
  it("requires the declared numeric source and formatter signature", () => {
    const valid = contract();
    expect(buildComponentIR(valid).dom).toBeDefined();
    const value = valid.props!.designed!.members!.find(prop => prop.name === "value")!;
    value.propType = { kind: "string" };
    expect(() => buildComponentIR(valid)).toThrow("FORMAT_BINDING_INVALID");
  });
  it("keeps a bound range and its name together when callers forward host attributes", () => {
    const input: ComponentContract = JSON.parse(JSON.stringify(contract()).replaceAll("--fsds-progress-", "--fsds-meter-"));
    input.name = "Meter";
    const ir = buildComponentIR(input);
    const root = ir.dom!;
    const react = generateReactComponentSource(ir, "../../primitives");
    expect(react).toMatch(/<Stack[^>]*\{\.\.\.rest\}[^>]*role="progressbar"[^>]*aria-valuenow=\{value\}[^>]*aria-label=\{label\}/);
    expect(react).toMatch(/Omit<HTMLAttributes<HTMLDivElement>, [^>]*"aria-valuenow"[^>]*"role"/);
    const vue = generateVueComponentSource(ir);
    expect(vue).toContain("defineOptions({ inheritAttrs: false });");
    expect(vue).toMatch(/<div[^>]*v-bind="\$attrs"[^>]*role="progressbar"[^>]*:aria-valuenow="props.value"[^>]*:aria-label="props.label"/);
    expect(root.ownedRangeAttributes).toEqual(["role", "aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-label"]);
    const anatomy = input.anatomy as { dom: { bindings: Record<string, string> } };
    delete anatomy.dom.bindings["aria-valuenow"];
    expect(buildComponentIR(input).dom!.ownedRangeAttributes).toBeUndefined();
  });
  it("refuses formatted attribute bindings", () => {
    const invalid = contract();
    const anatomy = invalid.anatomy as { dom: { bindings: Record<string, string> } };
    anatomy.dom.bindings["aria-valuetext"] = "format:formatValue(prop:value,literal:100)";
    expect(() => buildComponentIR(invalid)).toThrow("content-only");
  });
});

it("preserves empty formatted text in an Angular element without template padding", async () => {
  const { generateAngularComponentSource } = await import("./frameworks/angular/component-source.js");
  const ir = buildComponentIR(contract());
  const source = generateAngularComponentSource(ir);
  expect(source).toContain(">{{ (value == null ? '' : (formatValue ? formatValue(value, 100) : '' + value)) }}</span>");
});
