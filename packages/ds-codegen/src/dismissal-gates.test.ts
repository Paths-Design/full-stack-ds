import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ComponentContract, ContractDismissalTrigger } from "./contract.js";
import { buildComponentIR } from "./ir.js";
import { dismissalGateExpression, dismissalGateProps } from "./dismissal-gates.js";
import { generateVueComponentSource } from "./frameworks/vue/component-source.js";
import { generateAngularComponentSource } from "./frameworks/angular/component-source.js";
import { generateLitComponentSource } from "./frameworks/lit/component-source.js";

function fixture(): ComponentContract {
  return JSON.parse(readFileSync(resolve(__dirname, "../../ds-contracts/components/Dialog/Dialog.contract.json"), "utf8"));
}

describe("Escape owned by a rendered part", () => {
  function targeted(): ComponentContract {
    const contract: ComponentContract = JSON.parse(readFileSync(resolve(__dirname, "../../ds-contracts/components/Toast/Toast.contract.json"), "utf8"));
    contract.name = "TransientMessage";
    contract.dismissal = { triggers: [{ event: "escape", targetPart: "row" }] };
    return contract;
  }

  it("uses the trigger's declared part, including on a renamed contract", () => {
    const ir = buildComponentIR(targeted());
    expect(ir.keyboardActions).toEqual([{ part: "row", key: "Escape", op: "dismiss" }]);
    expect(generateVueComponentSource(ir)).toContain("handleRowKeydown");
    expect(generateAngularComponentSource(ir)).toContain("handleRowKeydown");
    expect(generateLitComponentSource(ir)).toContain("handleRowKeydown");
    expect(buildComponentIR(fixture()).keyboardActions).toEqual([]);
  });

  it("refuses a target that cannot receive Escape", () => {
    const contract = targeted();
    contract.dismissal!.triggers![0].targetPart = "missing";
    expect(() => buildComponentIR(contract)).toThrow(/missing.*no node/);
  });

  it("rejects a gated focused Escape or an absent disclosure channel", () => {
    const gated = targeted();
    gated.dismissal!.triggers![0].defaultEnabled = false;
    expect(() => buildComponentIR(gated)).toThrow(/unconditional trigger/);
    const noChannel = targeted();
    // Isolate the key binding. The timer also requires a visibility channel.
    delete noChannel.motion?.countdown;
    noChannel.channels = {};
    expect(() => buildComponentIR(noChannel)).toThrow(/exactly one boolean channel/);
  });

  it("refuses a second Escape owner and ambiguous outside-click ownership", () => {
    for (const event of ["escape", "outsideClick"] as const) {
      const contract = targeted();
      contract.dismissal!.triggers!.push({ event });
      expect(() => buildComponentIR(contract)).toThrow(/document dismissal/);
    }
  });
});

describe("dismissal conjunction", () => {
  it("forwards renamed dismissal policies as live properties to persistent behaviors", () => {
    const contract = fixture();
    contract.name = "PolicyProbe";
    contract.props!.styled!.members!.find(prop => prop.name === "closeOnEscape")!.name = "allowExit";
    contract.dismissal!.triggers![0].enabledBy = "allowExit";
    const ir = buildComponentIR(contract);
    expect(generateVueComponentSource(ir)).toContain("get allowExit() { return props.allowExit; }");
    const angular = generateAngularComponentSource(ir);
    expect(angular).toContain("const readDismissalAllowExit = () => this.allowExit;");
    expect(angular).toContain("get allowExit() { return readDismissalAllowExit(); }");
    expect(angular).not.toContain("const host = this;");
    expect(generateLitComponentSource(ir)).toContain("get allowExit() { return host.allowExit; }");
  });
  it("normalizes renamed boolean gates and requires both, including defaulted omissions", () => {
    const contract = fixture();
    const members = contract.props!.styled!.members!;
    const gateA = members.find(prop => prop.name === "dismissible")!;
    const gateB = members.find(prop => prop.name === "closeOnBackdropClick")!;
    // Add independent names so the original DOM bindings remain valid.
    members.push({ ...gateA, name: "allowDismiss" }, { ...gateB, name: "allowBackdrop" });
    const trigger = contract.dismissal!.triggers![1];
    trigger.enabledByAll = ["allowDismiss", "allowBackdrop"];
    const normalized = buildComponentIR(contract).behavior.normalizedDismissalTriggers[1];
    expect(dismissalGateProps(normalized)).toEqual(["allowDismiss", "allowBackdrop"]);
    const expression = dismissalGateExpression(normalized, name => `props.${name}`);
    const evaluate = new Function("props", `return ${expression}`);
    for (const a of [true, false, undefined]) for (const b of [true, false, undefined]) {
      expect(evaluate({ allowDismiss: a, allowBackdrop: b })).toBe((a ?? true) && (b ?? true));
    }
    normalized.defaultEnabled = false;
    expect(new Function("props", `return ${dismissalGateExpression(normalized, name => `props.${name}`)}`)({})).toBe(false);
    expect(contract.dismissal!.triggers![0]).toMatchObject({ event: "escape", enabledBy: "closeOnEscape" });
  });

  it.each([
    { enabledByAll: [] },
    { enabledByAll: ["dismissible", "dismissible"] },
    { enabledByAll: ["missing"] },
    { enabledByAll: ["size"] },
    { enabledByAll: ["dismissible"], enabledBy: "closeOnBackdropClick" },
    { enabledByAll: ["dismissible"], event: "escape" },
  ] satisfies Partial<ContractDismissalTrigger>[])("rejects invalid or unsupported gates: %j", invalid => {
    const contract = fixture();
    Object.assign(contract.dismissal!.triggers![1], invalid);
    expect(() => buildComponentIR(contract)).toThrow(/dismissal enabledByAll/);
  });

  it("retains scalar and ungated policy defaults", () => {
    expect(dismissalGateExpression({ event: "escape", enabledByProp: "permit", defaultEnabled: false }, name => name)).toBe("(permit ?? false)");
    expect(dismissalGateExpression({ event: "overlayClick", defaultEnabled: false }, name => name)).toBe("false");
  });
});
