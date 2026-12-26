import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { ComponentContract } from "./contract.js";
import { buildComponentIR } from "./ir.js";
import { generateReactComponentSource } from "./frameworks/react/component-source.js";
import { generateVueComponentSource } from "./frameworks/vue/component-source.js";
import { generateSvelteComponentSource } from "./frameworks/svelte/component-source.js";
import { generateAngularComponentSource } from "./frameworks/angular/component-source.js";
import { generateLitComponentSource } from "./frameworks/lit/component-source.js";

const load = (name: string) => JSON.parse(readFileSync(
  resolve(__dirname, "../../ds-contracts/components", name, `${name}.contract.json`), "utf8",
)) as ComponentContract;

describe("field association adapters", () => {
  it("derives the native control identity and text channel from the slotted relationship", () => {
    const contract = load("Field");
    contract.name = "AccountComposer";
    const { fieldAssociation } = buildComponentIR(contract);
    expect(fieldAssociation?.provides).toMatchObject({
      controlSlug: "control",
      controlSlot: "control",
      controlIdProp: "id",
      controlNameProp: "name",
      textChannel: { valueProp: "value", defaultValueProp: "defaultValue", changeHandlerProp: "onChange" },
    });
    contract.relationships = [];
    expect(buildComponentIR(contract).fieldAssociation).toBeUndefined();
  });

  it("selects the declared outlet even when it differs from the control part", () => {
    const contract = load("Field");
    contract.name = "AccountComposer";
    const renamed = JSON.parse(JSON.stringify(contract, (_key, value) =>
      value?.tag === "slot" && value.name === "control" ? { ...value, name: "entry" } : value,
    ));
    renamed.slots.entry = renamed.slots.control;
    delete renamed.slots.control;
    const ir = buildComponentIR(renamed);
    expect(ir.fieldAssociation?.provides?.controlSlot).toBe("entry");
    const react = generateReactComponentSource(ir, "../../primitives/stack");
    expect(react).toContain("<FieldAssociationContext.Provider value={fieldAssociationValue}>{slots?.entry}</FieldAssociationContext.Provider>");
    expect(react).toContain("<FieldAssociationContext.Provider value={null}>");
    const vue = generateVueComponentSource(ir);
    expect(vue).toContain('createFieldScope(fieldAssociationValue, "entry")');
    expect(vue).toContain('<FieldControlScope :context="fieldContext"><FieldControlContent /></FieldControlScope>');
    expect(vue).toContain('<slot name="help" />');
    const svelte = generateSvelteComponentSource(ir);
    expect(svelte).toContain("<FieldControlScope association={() => fieldAssociationValue} content={entry} />");
    expect(svelte).toContain("{@render help?.()}");
    const angular = generateAngularComponentSource(ir);
    expect(angular).toMatch(/data-fsds-field-control-slot="">\s*<ng-content select="\[slot=entry\]" \/>/);
    expect(angular.match(/data-fsds-field-control-slot/g)).toHaveLength(1);
    expect(generateLitComponentSource(ir)).toContain('provideField(this, "entry"');
  });

  it("passes text only to a declared text control", () => {
    const text = load("Input");
    text.name = "AccountEntry";
    const input = buildComponentIR(text);
    expect(input.fieldAssociation?.consumerTextChannel).toBe("value");
    for (const name of ["Checkbox", "Switch"]) {
      const control = buildComponentIR(load(name));
      expect(control.fieldAssociation?.consumerPart).toBeTruthy();
      expect(control.fieldAssociation?.consumerTextChannel).toBeUndefined();
    }
    delete text.fieldAssociation;
    expect(buildComponentIR(text).fieldAssociation).toBeUndefined();
  });
});
