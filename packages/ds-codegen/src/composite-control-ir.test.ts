import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ComponentContract } from "./contract.js";
import { buildComponentIR } from "./ir.js";

const CONTRACTS_ROOT = resolve(__dirname, "../../ds-contracts/components");

function loadContract(name: string): ComponentContract {
  return JSON.parse(
    readFileSync(resolve(CONTRACTS_ROOT, name, `${name}.contract.json`), "utf8"),
  ) as ComponentContract;
}

function findPart(node: ReturnType<typeof buildComponentIR>["dom"], part: string) {
  if (!node) throw new Error("fixture requires anatomy.dom");
  if (node.part === part) return node;
  for (const child of node.children) {
    const match = findPartOrNull(child, part);
    if (match) return match;
  }
  throw new Error(`missing part ${part}`);
}

function findPartOrNull(
  node: NonNullable<ReturnType<typeof buildComponentIR>["dom"]>,
  part: string,
): typeof node | null {
  if (node.part === part) return node;
  for (const child of node.children) {
    const match = findPartOrNull(child, part);
    if (match) return match;
  }
  return null;
}

describe("CompositeControlIR", () => {
  it("locates segmented editing policy via declared references after renaming", () => {
    const c = loadContract("OTP");
    c.name = "SegmentedCode";
    const ir = buildComponentIR(c);
    const expected = { modeProp: "mode", completionProp: "onComplete", lengthProp: "length" };
    expect(ir.compositeControl?.segmentPolicy).toEqual(expected);
    expect(findPart(ir.dom, "field").segmentPolicy).toEqual(expected);
  });

  it.each([
    ["modeProp", "value"],
    ["completionProp", "missing"],
    ["completionProp", "onChange"],
    ["completionProp", "value"],
    ["lengthProp", "value"],
  ] as const)("rejects invalid segmented policy %s = %s", (key, ref) => {
    const c = loadContract("OTP");
    c.compositeControl!.segmentPolicy = {
      modeProp: "mode", completionProp: "onComplete", lengthProp: "length", [key]: ref,
    };
    expect(() => buildComponentIR(c)).toThrow(/segmentPolicy/);
  });

  it("derives native radio reconciliation from host and accepted-selection facts after renaming", () => {
    const contract = loadContract("RadioGroup");
    contract.name = "ChoiceSet";
    const ir = buildComponentIR(contract);
    expect(ir.compositeControl?.nativeRadio).toBe(true);
    expect(findPart(ir.dom, "option").nativeRadioChannel).toBe("selection");
    for (const name of ["Select", "OTP"]) {
      const other = buildComponentIR(loadContract(name));
      expect(other.compositeControl?.nativeRadio).toBe(false);
      expect(findPart(other.dom, other.compositeControl!.part.name).nativeRadioChannel).toBeUndefined();
    }
  });

  it.each([
    ["checked", "literal:true"],
    ["value", "iter:item.label"],
  ] as const)("does not infer native value identity from an unrelated %s binding", (key, value) => {
    const contract = loadContract("RadioGroup");
    const dom = contract.anatomy && !Array.isArray(contract.anatomy) ? contract.anatomy.dom : undefined;
    if (!dom) throw new Error("fixture requires DOM");
    const visit = (node: typeof dom): void => {
      if (node.part === "option") node.bindings = { ...node.bindings, [key]: value };
      for (const child of node.children ?? []) visit(child);
    };
    visit(dom);
    const ir = buildComponentIR(contract);
    expect(ir.compositeControl?.nativeRadio).toBe(false);
    expect(findPart(ir.dom, "option").nativeRadioChannel).toBeUndefined();
  });

  it.each([
    ["Select", "option", "selection", "collection-selection", "activation", "click", "channelUpdate"],
    ["RadioGroup", "option", "selection", "collection-selection", "change", "change", "channelCall"],
    ["OTP", "field", "value", "segmented-text", "input", "input", "channelUpdate"],
  ] as const)(
    "lowers %s repeated-item ownership and synthesizes its commit event",
    (name, part, channel, interactionModel, commit, event, updateKind) => {
      const ir = buildComponentIR(loadContract(name));
      expect(ir.compositeControl).toMatchObject({
        part: { name: part },
        channel: { name: channel },
        interactionModel,
        commit,
        event,
        update: { kind: updateKind, channel },
      });
      expect(findPart(ir.dom, part).events[event]).toMatchObject({
        kind: updateKind,
        channel,
      });
    },
  );

  it("attaches segmented keyboard ownership independently of the component name", () => {
    const contract = loadContract("OTP");
    contract.name = "AccessCode";
    contract.cssPrefix = "access-code";
    const ir = buildComponentIR(contract);
    const field = findPart(ir.dom, "field");
    expect(field.segmentedText).toBe(true);
    for (const name of ["label", "fieldLabel"]) {
      expect(ir.styledProps.find(p => p.name === name)?.required).toBe(true);
    }
    expect(field.events.keydown).toEqual(field.events.input);
    expect(field.bindings.value).toBeUndefined();
    expect(ir.compositeControl?.interactionModel).toBe("segmented-text");
  });

  it("fails loud when anatomy duplicates composite-control event authority", () => {
    const contract = loadContract("Select");
    const dom = contract.anatomy && !Array.isArray(contract.anatomy)
      ? contract.anatomy.dom
      : undefined;
    // Probe built from the INTACT contract: Select's roving keyboard
    // behaviors legitimately require compositeControl, so stripping it here
    // would fail in fixture preparation instead of exercising the
    // duplicate-authority assertion below.
    const option = findPartOrNull(buildComponentIR(contract).dom!, "option");
    if (!dom || !option) throw new Error("fixture requires option DOM");

    const rawOption = (() => {
      const visit = (node: NonNullable<typeof dom>): NonNullable<typeof dom> | null => {
        if (node.part === "option") return node;
        for (const child of node.children ?? []) {
          const match = visit(child);
          if (match) return match;
        }
        return null;
      };
      return visit(dom);
    })();
    if (!rawOption) throw new Error("fixture requires raw option DOM");
    rawOption.events = { click: "channel:selection.onChange(iter:item.value)" };

    expect(() => buildComponentIR(contract)).toThrow(
      /compositeControl owns the selection commit; remove authored anatomy\.dom events/,
    );
  });

  it("rejects arbitrary update strings instead of passing code to emitters", () => {
    const contract = loadContract("OTP");
    contract.compositeControl = {
      ...contract.compositeControl!,
      update: "doSomething(iter:index)",
    };
    expect(() => buildComponentIR(contract)).toThrow(
      /must be a closed channelCall or channelUpdate expression/,
    );
  });
});
