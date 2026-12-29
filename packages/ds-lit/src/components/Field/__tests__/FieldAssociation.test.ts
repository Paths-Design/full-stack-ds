import { describe, expect, it } from "vitest";
import { FieldElement } from "../Field.js";
import { InputElement } from "../../Input/Input.js";

const native = (input: InputElement) => input.shadowRoot!.querySelector("input")!;
const control = () => Object.assign(new InputElement(), { slot: "control" });

describe("Field control ownership", () => {
  it("initializes a slotted control before first render, then releases its identity and callbacks", async () => {
    const changes: string[] = [];
    const field = Object.assign(new FieldElement(), {
      id: "account", name: "email", defaultValue: "قبل", onChange: (value: string) => changes.push(value),
    });
    const child = control();
    field.append(child);
    document.body.append(field);
    try {
      child.formResetCallback();
      await field.updateComplete;
      await child.updateComplete;
      const input = native(child);
      expect([input.id, input.name, input.value]).toEqual(["account", "email", "قبل"]);
      expect([child.value, child.defaultValue, child.name]).toEqual([undefined, undefined, undefined]);
      input.value = "بعد";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await child.updateComplete;
      expect(changes).toEqual(["بعد"]);
      expect(input.value).toBe("بعد");
      child.formResetCallback();
      expect(input.value).toBe("قبل");
      const replacement = control();
      document.body.append(child);
      field.append(replacement);
      replacement.formResetCallback();
      await field.updateComplete;
      await replacement.updateComplete;
      await child.updateComplete;
      expect([native(replacement).name, native(replacement).value]).toEqual(["email", "قبل"]);
      expect([input.id, input.name]).toEqual(["", ""]);
      input.value = "خارج";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      expect(changes).toEqual(["بعد"]);
    } finally {
      field.remove();
      child.remove();
    }
  });

  it("updates the projected identity, honors refused edits and leaves explicit child defaults alone", async () => {
    const changes: string[] = [];
    const request = (value: string) => changes.push(value);
    const field = Object.assign(new FieldElement(), { name: "email", value: "قبل", onChange: request });
    const child = Object.assign(control(), { onChange: request });
    field.append(child);
    document.body.append(field);
    try {
      await field.updateComplete;
      await child.updateComplete;
      const input = native(child);
      expect(input.id).toContain("email");
      expect(input.value).toBe("قبل");
      input.value = "بعد";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await child.updateComplete;
      expect(input.value).toBe("قبل");
      expect(changes).toEqual(["بعد"]);
      Object.assign(field, { name: "changed", id: "owner", value: "بعد" });
      await field.updateComplete;
      await child.updateComplete;
      expect([input.id, input.name, input.value]).toEqual(["owner", "changed", "بعد"]);
      const replacement = Object.assign(control(), { name: "local", defaultValue: "خاص" });
      child.replaceWith(replacement);
      await replacement.updateComplete;
      expect([native(replacement).name, native(replacement).value]).toEqual(["local", "خاص"]);
    } finally {
      field.remove();
    }
  });
});
