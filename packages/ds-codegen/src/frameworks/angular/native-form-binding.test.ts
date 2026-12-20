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

describe("Angular native reset lifecycle emission", () => {
  it.each(["Input", "TextField", "Checkbox", "Switch", "RadioGroup"])("binds reset to the current form for %s", name => {
    const source = generateAngularComponentSource(corpusIR(name));
    expect(source).toContain("const root = host.getRootNode();");
    expect(source).toContain('root.addEventListener("reset", reset, true)');
    expect(source).toContain("ngAfterViewInit(): void { this.nativeFormReset(); }");
    expect(source).toContain("const owner = event.target;");
    expect(source).toContain("if (!controls().some(input => input.form === owner)) return;");
    expect(source).toContain("event.defaultPrevented || destroy.destroyed || !controls().some(input => input.isConnected && input.form === owner)");
    expect(source).toContain('destroy.onDestroy(() => root.removeEventListener("reset", reset, true))');
    const deferred = source.slice(source.indexOf("queueMicrotask(() => {", source.indexOf("const owner = event.target;")));
    expect(deferred.split("});")[0]).not.toContain("event.target");
    expect(deferred).toContain("if (event.eventPhase === Event.NONE) finish();");
    expect(deferred).toContain("else setTimeout(finish, 0);");
    expect(source).toContain("if (!event.composedPath().includes(root)) reset(event);");
    expect(source).toContain('form.addEventListener("reset", moved, true)');
    expect(source).toContain('destroy.onDestroy(() => form.removeEventListener("reset", moved, true))');
    const finish = source.slice(source.indexOf("const finish = () => {", source.indexOf("const owner = event.target;")));
    expect(finish.split("};")[0]).not.toContain("event.target");
    expect(source).toMatch(/this.behavior.reset(Value|Checked|Selection)\(\)/);
  });
});
