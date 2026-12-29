import { describe, expect, it } from "vitest";
import { corpusIR } from "../corpus-fixtures.js";
import { generateVueComponentSource } from "./component-source.js";
import { generateSvelteComponentSource } from "../svelte/component-source.js";

describe("native reset realization", () => {
  it.each(["Input", "Checkbox", "Switch", "TextField", "RadioGroup"])("binds %s through its native carrier", name => {
    expect(generateVueComponentSource(corpusIR(name))).toContain("v-native-form-reset");
    expect(generateSvelteComponentSource(corpusIR(name))).toContain("use:nativeFormReset");
  });
  it.each(["Checkbox", "Switch"])("composes %s checked restoration after the generated request", name => {
    expect(generateSvelteComponentSource(corpusIR(name))).toContain("nativeFormReset.requestChange(e.currentTarget");
  });
  it("preserves immediate settings that explicitly do not participate in forms", () => {
    expect(generateVueComponentSource(corpusIR("ToggleSwitch"))).not.toContain("native-form-reset");
    expect(generateSvelteComponentSource(corpusIR("ToggleSwitch"))).not.toContain("native-form-reset");
  });
});
