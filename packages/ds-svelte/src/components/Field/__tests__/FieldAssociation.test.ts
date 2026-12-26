import { describe, expect, it } from "vitest";
import type { Component } from "svelte";
import { fireEvent, render } from "@testing-library/svelte";
import Fixture from "./FieldAssociationFixture.svelte";
import Input from "../../Input/Input.svelte";

/**
 * FEAT-A11Y-LABEL-ID-ASSOCIATION-01 — end-to-end field association
 * (Svelte). Pins the cross-component mechanism: Field provides the
 * generated control id + describedby ids through setContext (a reactive
 * getter over a $derived), and a slotted Input binds them on its root.
 */
describe("Field ↔ Input association", () => {
  it("limits submission, label and text ownership to the control snippet", async () => {
    const edits: string[] = [];
    const { container } = render(Fixture, {
      props: { id: "primary", defaultValue: "example", secondary: true, onChange: (value: string) => edits.push(value) },
    });
    const primary = container.querySelector<HTMLInputElement>(".field__control input")!;
    const auxiliary = container.querySelector<HTMLInputElement>(".field__help input")!;
    expect(container.querySelectorAll('[id="primary"]')).toHaveLength(1);
    expect(container.querySelector("label")!.control).toBe(primary);
    expect(primary.name).toBe("email");
    expect(primary.value).toBe("example");
    expect(auxiliary.name).toBe("");
    expect(auxiliary.hasAttribute("aria-describedby")).toBe(false);
    expect(auxiliary.value).toBe("secondary");
    await fireEvent.input(auxiliary, { target: { value: "other" } });
    expect(edits).toEqual([]);
    await fireEvent.input(primary, { target: { value: "current" } });
    expect(edits).toEqual(["current"]);
  });

  it("applies the composer default and routes an edit to its owner once", async () => {
    const edits: string[] = [];
    const { container } = render(Fixture, {
      props: { id: "account", defaultValue: "قبل", onChange: (value: string) => edits.push(value) },
    });
    const input = container.querySelector("input")!;
    expect(input.id).toBe("account");
    expect(input.name).toBe("email");
    expect(container.querySelector("label")!.control).toBe(input);
    expect(input.value).toBe("قبل");
    await fireEvent.input(input, { target: { value: "بعد" } });
    expect(input.value).toBe("بعد");
    expect(edits).toEqual(["بعد"]);
  });

  it("wires label[for] → slotted input id through context", () => {
    const { container } = render(
      Fixture as unknown as Component<Record<string, unknown>>,
      { props: {} },
    );
    const label = container.querySelector("label.field__label");
    const input = container.querySelector("input");
    const forId = label?.getAttribute("for");
    expect(forId).toBeTruthy();
    expect(input?.getAttribute("id")).toBe(forId);
  });

  it("delivers the help id to the control's aria-describedby while not invalid", () => {
    const { container } = render(
      Fixture as unknown as Component<Record<string, unknown>>,
      { props: {} },
    );
    const helpId = container
      .querySelector(".field__help")
      ?.getAttribute("id");
    expect(helpId).toBeTruthy();
    expect(
      container.querySelector("input")?.getAttribute("aria-describedby"),
    ).toBe(helpId);
  });

  it("switches aria-describedby to the error id when status=invalid", () => {
    const { container } = render(
      Fixture as unknown as Component<Record<string, unknown>>,
      { props: { status: "invalid" } },
    );
    const errorId = container
      .querySelector(".field__error")
      ?.getAttribute("id");
    expect(errorId).toBeTruthy();
    expect(
      container.querySelector("input")?.getAttribute("aria-describedby"),
    ).toBe(errorId);
  });

  it("renders a standalone Input without generated ids (no provider)", () => {
    const { container } = render(
      Input as unknown as Component<Record<string, unknown>>,
      { props: {} },
    );
    const input = container.querySelector("input");
    expect(input?.getAttribute("id")).toBeNull();
    expect(input?.getAttribute("aria-describedby")).toBeNull();
  });
});
