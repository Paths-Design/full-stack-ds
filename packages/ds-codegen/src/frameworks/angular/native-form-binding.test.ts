import { describe, expect, it } from "vitest";
import { corpusIR } from "../corpus-fixtures.js";
import { generateAngularComponentSource } from "./component-source.js";
import { generateReactComponentSource } from "../react/component-source.js";

describe("native successful-control metadata", () => {
  it.each(["Input", "TextField"])("omits absent string metadata in Angular %s without changing live text values", name => {
    const source = generateAngularComponentSource(corpusIR(name));
    expect(source).toContain('[attr.name]="name"');
    expect(source).toContain('[attr.type]="type"');
    expect(source).toContain('[value]="behavior.value()"');
    expect(source).not.toContain('[name]="name"');
  });
  it.each(["Checkbox", "Switch"])("preserves native default value in Angular %s", name => {
    const source = generateAngularComponentSource(corpusIR(name));
    expect(source).toContain('[attr.value]="value"');
    expect(source).toContain('[attr.name]="name"');
    expect(source).toContain('[checked]="behavior.checked()"');
  });
  it.each(["Checkbox", "Switch"])("supplies React native checkbox default for %s", name => {
    const source = generateReactComponentSource(corpusIR(name), "../../primitives/stack");
    expect(source).toContain('value={value ?? "on"}');
    expect(source).toContain('checked={checked}');
  });
});
