// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import type { ComponentContract } from "./contract.js";
import { buildComponentIR } from "./ir.js";
import { formSerializerSource } from "./form-submission.js";
import { generateReactComponentSource } from "./frameworks/react/component-source.js";
import { generateVueComponentSource } from "./frameworks/vue/component-source.js";
import { generateSvelteComponentSource } from "./frameworks/svelte/component-source.js";
import { generateAngularComponentSource } from "./frameworks/angular/component-source.js";
import { generateLitComponentSource } from "./frameworks/lit/component-source.js";

function ir(name: string) {
  return buildComponentIR(JSON.parse(readFileSync(resolve(`packages/ds-contracts/components/${name}/${name}.contract.json`), "utf8")) as ComponentContract);
}

describe("assembled native form values", () => {
  it.each(["Calendar", "OTP"])("provides a named carrier for %s", name => {
    const component = ir(name);
    expect(component.formSubmission).toMatchObject({ nameProp: "name", value: { kind: "channel", channel: "value", field: "value" } });
    expect(component.dom?.formSubmission).toEqual(component.formSubmission);
  });

  it.each([
    { live: ["0012"], defaults: ["00"] },
    { live: ["a", "b"], defaults: ["b", "a", "a"] },
    { live: ["", "00"], defaults: [] },
    { live: [], defaults: ["", "00"] },
    { live: ["same", "same"], defaults: ["same", "same"] },
  ])("keeps current and reset entries independent for $live and $defaults", ({ live, defaults }) => {
    const source = ts.transpile(formSerializerSource(ir("Calendar"), true));
    const options = new Function(`${source}; return fsdsFormOptions;`)() as
      (current: string[], initial: string[]) => Array<{ value: string; selected: boolean; defaultSelected: boolean }>;
    const original = document.createElement("form"), owner = document.createElement("form");
    const control = document.createElement("select");
    control.hidden = control.multiple = true;
    control.name = "entry";
    original.append(control);
    for (const item of options(live, defaults)) {
      control.add(new Option(item.value, item.value, item.defaultSelected, item.selected));
    }
    owner.append(control);
    original.reset();
    const data = () => new FormData(owner).getAll("entry");
    expect(new FormData(original).has("entry")).toBe(false);
    expect(data()).toEqual(live);
    control.disabled = true;
    expect(data()).toEqual([]);
    control.disabled = false;
    owner.addEventListener("reset", event => event.preventDefault(), { once: true });
    owner.reset();
    expect(data()).toEqual(live);
    owner.reset();
    expect(data()).toEqual(defaults);
  });

  it.each(["Checkbox", "Input", "TextField", "Switch", "RadioGroup", "ToggleSwitch"])("does not duplicate native carriers for %s", name => {
    expect(ir(name).formSubmission).toBeUndefined();
  });

  it("serializes dates using local calendar components in accepted selection order", () => {
    const source = ts.transpile(formSerializerSource(ir("Calendar")));
    const serialize = new Function(`${source}; return fsdsFormValues;`)() as (v: unknown, encoding: string, omit: boolean) => string[];
    const start = new Date(2031, 2, 7, 0, 1);
    const end = new Date(2031, 2, 9, 23, 59);
    expect(serialize(start, "date", true)).toEqual(["2031-03-07"]);
    expect(serialize([start, end], "date", true)).toEqual(["2031-03-07", "2031-03-09"]);
    expect(serialize([end, start], "date", true)).toEqual(["2031-03-09", "2031-03-07"]);
    expect(serialize([start], "date", true)).toEqual(["2031-03-07"]);
    expect(serialize(null, "date", true)).toEqual([]);
    expect(serialize(new Date(NaN), "date", true)).toEqual([]);
    expect(serialize("2031-03-07", "date", true)).toEqual([]);
    expect(serialize("", "string", false)).toEqual([""]);
    expect(serialize("", "string", true)).toEqual([]);
    expect(serialize("0012", "string", false)).toEqual(["0012"]);
    expect(serialize(null, "string", false)).toEqual([]);
  });

  it.each([
    "Pacific/Kiritimati", "America/Los_Angeles",
  ])("preserves calendar dates across UTC boundaries in %s", zone => {
    const source = ts.transpile(formSerializerSource(ir("Calendar")));
    const output = execFileSync(process.execPath, ["-e", `${source}; console.log(JSON.stringify(fsdsFormValues([new Date(2031, 2, 7, 0, 1), new Date(2031, 2, 7, 23, 59)], 'date', true)));`], { env: { ...process.env, TZ: zone }, encoding: "utf8" });
    expect(JSON.parse(output)).toEqual(["2031-03-07", "2031-03-07"]);
  });

  it.each([
    ["react", (name: string) => generateReactComponentSource(ir(name), "../../primitives/stack")],
    ["vue", (name: string) => generateVueComponentSource(ir(name))],
    ["svelte", (name: string) => generateSvelteComponentSource(ir(name))],
    ["angular", (name: string) => generateAngularComponentSource(ir(name))],
    ["lit", (name: string) => generateLitComponentSource(ir(name))],
  ] as const)("renders accepted values through hidden carriers in %s", (_target, generate) => {
    for (const name of ["Calendar", "OTP"]) {
      const source = generate(name);
      expect(source).toContain('type="hidden" data-fsds-form-value=""');
      expect(source).toContain("function fsdsFormValues(");
      if (name === "OTP") {
        expect(source.match(/function fsdsEditSegment\(/g)).toHaveLength(1);
        expect(source).toMatch(/fsdsEditSegment\((?:e(?:\.nativeEvent)?|event), index,/);
        expect(source).toMatch(/(?:@paste|onpaste|onPaste|\(paste\))=/);
      } else {
        expect(source).not.toContain("fsdsEditSegment");
      }
      expect(source).toContain("disabled");
      expect(source).toContain(name === "Calendar" ? "'date', true" : "'string', false");
    }
  });
});
