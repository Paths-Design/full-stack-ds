import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { ComponentContract } from "./contract.js";
import { buildComponentIR } from "./ir.js";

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
