// @vitest-environment jsdom
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { buildComponentIR } from "./ir.js";
import { segmentEditorSource } from "./segment-editor.js";

describe("deferred reset edit ordering", () => {
  it("distinguishes partial and completed edits without treating invalid text or navigation as a request", () => {
    const ir = buildComponentIR(JSON.parse(readFileSync(
      resolve(__dirname, "../../ds-contracts/components/OTP/OTP.contract.json"), "utf8",
    )));
    const source = ts.transpile(segmentEditorSource(ir, true));
    const edit = new Function(`${source}; return fsdsEditSegment;`)() as (
      event: Event, index: number, length: number, mode: string, read: () => string,
      request: (input: string) => void, pending: { revision?: number; current?: unknown },
    ) => void;
    const control = document.createElement("div");
    const inputs = [document.createElement("input"), document.createElement("input")];
    control.append(...inputs);
    const pending: { revision?: number; current?: unknown } = {};
    const changes: string[] = [];
    const revisions: (number | undefined)[] = [];
    let value = "";
    for (const [index, input] of inputs.entries()) {
      const apply = (event: Event) => edit(event, index, 2, "numeric", () => value, next => {
        changes.push(next);
        value = next;
        revisions.push(pending.revision);
      }, pending);
      input.addEventListener("input", apply);
      input.addEventListener("keydown", apply);
    }
    const type = (index: number, text: string) => {
      inputs[index]!.value = text;
      inputs[index]!.dispatchEvent(new Event("input"));
    };
    type(0, "0");
    expect(pending.revision).toBe(1);
    expect(pending.current).toBeUndefined();
    type(1, "x");
    type(0, "0");
    inputs[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    expect(pending.revision).toBe(1);
    type(1, "2");
    expect(pending.revision).toBe(2);
    expect(pending.current).toMatchObject({ previous: "0", next: "02" });
    inputs[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace" }));
    expect(pending.revision).toBe(3);
    expect(pending.current).toBeUndefined();
    expect(revisions).toEqual([1, 2, 3]);
    expect(changes).toEqual(["0", "02", "0"]);
  });
});
