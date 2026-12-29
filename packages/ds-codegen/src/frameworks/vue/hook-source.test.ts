import { describe, expect, it } from "vitest";
import { buildComponentIR } from "../../ir.js";
import { corpusIR, loadCorpusContract } from "../corpus-fixtures.js";
import { generateVueHookSource } from "./hook-source.js";

describe("generateVueHookSource — real corpus contracts", () => {
  it("returns null for behavior-less contracts", () => {
    for (const name of ["Button", "Progress", "Badge", "Text"]) {
      expect(generateVueHookSource(corpusIR(name)), name).toBeNull();
    }
  });

  it("emits compound context wiring for Tabs", () => {
    const source = generateVueHookSource(corpusIR("Tabs"));

    expect(source).toContain(
      `import { createCompoundContext, useControllableState } from "../../primitives/index.js";`,
    );
    expect(source).toContain(`export interface UseTabsOptions`);
    expect(source).toContain(`export interface UseTabsResult`);
  });

  it("emits compound context wiring for the Accordion disclosure", () => {
    const source = generateVueHookSource(corpusIR("Accordion"));

    expect(source).toContain(`createCompoundContext`);
    expect(source).toContain(`export interface UseAccordionOptions`);
  });

  it("emits anchor-toggle wiring for Select's open channel", () => {
    const source = generateVueHookSource(corpusIR("Select"));

    expect(source).toContain(`useAnchorToggle`);
    expect(source).toContain(`export interface UseSelectOptions`);
  });

  it("emits dismissal, focus-trap and scroll-lock wiring for Dialog", () => {
    const source = generateVueHookSource(corpusIR("Dialog"));

    expect(source).toContain(`useDismissal`);
    expect(source).toContain(`useFocusTrap`);
    expect(source).toContain(`useScrollLock`);
  });

  it("binds Toast Escape to its item without document or pointer dismissal", () => {
    const source = generateVueHookSource(corpusIR("Toast"));

    expect(source).not.toMatch(/AnchorToggle|useDismissal|createDismissal|DismissalController/);
    expect(source).toContain("handleItemKeydown");
    expect(source).toContain(`export interface UseToastOptions`);
  });

  it("emits a plain composable for OTP", () => {
    const source = generateVueHookSource(corpusIR("OTP"));

    expect(source).toContain(
      `export function useOTP(options: UseOTPOptions = {}): UseOTPResult {`,
    );
  });
});

describe("CODEGEN-EMIT-LINT-HYGIENE-01: vue hook import hygiene", () => {
  it("Toast imports only the state primitive it consumes", () => {
    const source = generateVueHookSource(corpusIR("Toast"));

    expect(source).toContain(`import { type Ref } from "vue";`);
    expect(source).toContain(
      `import { useControllableState } from "../../primitives/index.js";`,
    );
    expect(source).not.toContain("useAnchorToggle");
  });

  it("Command imports the panel ref used by its open-gated focus trap", () => {
    const source = generateVueHookSource(corpusIR("Command"));

    expect(source).toContain(`import { ref, type Ref } from "vue";`);
    expect(source).toContain("const panelRef = ref<HTMLElement | null>(null);");
    expect(source).toMatch(/useFocusTrap\(panelRef, \{\s*active: open,/);
    const contract = loadCorpusContract("Command");
    contract.focus!.strategy = "manual";
    const manual = buildComponentIR(contract);
    expect(manual.interaction?.focusContainer).toBe(false);
    const withoutTrap = generateVueHookSource(manual);
    expect(withoutTrap).toContain("useDismissal({");
    expect(withoutTrap).not.toContain("panelRef");
    expect(withoutTrap).not.toContain("useAnchorToggle");
    expect(withoutTrap).not.toContain("useFocusTrap");
    expect(withoutTrap).toContain(`import { type Ref } from "vue";`);
    expect(withoutTrap).not.toMatch(/import \{[^}]*\bref\b[^}]*\} from "vue";/);
  });

  it("Tabs keeps the full compound import set it actually uses", () => {
    const source = generateVueHookSource(corpusIR("Tabs"));

    expect(source).toContain(
      `import { createCompoundContext, useControllableState } from "../../primitives/index.js";`,
    );
  });
});
