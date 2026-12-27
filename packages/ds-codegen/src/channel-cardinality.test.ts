import ts from "typescript";
import { channelValueType } from "./channel-cardinality.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ComponentContract } from "./contract.js";
import { buildComponentIR } from "./ir.js";

function source(name = "Accordion"): ComponentContract {
  return JSON.parse(readFileSync(resolve(__dirname, `../../ds-contracts/components/${name}/${name}.contract.json`), "utf8"));
}

describe("channel cardinality", () => {
  it("derives the scalar, list and default from the declared mode without identifying the component", () => {
    const fixture = source();
    fixture.name = "Renamed";
    fixture.cssPrefix = "accordion";
    const channel = buildComponentIR(fixture).behavior.normalizedChannels[0]!;
    expect(channel.cardinality).toEqual({
      prop: "type", single: "single", multiple: "multiple", defaultMode: "single", itemType: "string",
    });
    expect(buildComponentIR(source("Tabs")).behavior.normalizedChannels[0]).not.toHaveProperty("cardinality");
  });

  it.each(["mode", "default", "choices", "duplicates", "value", "initial", "event", "callback", "arms"])("rejects inconsistent %s", defect => {
    const fixture = source();
    const channel = fixture.channels!.openness!;
    const member = (key: string) => fixture.props!.styled!.members!.find(p => p.name === key)!;
    if (defect === "mode") channel.cardinality!.prop = "missing";
    if (defect === "default") member("type").default = "missing";
    if (defect === "choices") fixture.types!.AccordionType!.values = ["single", "other"];
    if (defect === "duplicates") channel.cardinality!.multiple = channel.cardinality!.single;
    if (defect === "value") member("value").type = "string";
    if (defect === "initial") member("defaultValue").type = "string[]";
    if (defect === "event") channel.callbackKind = "event";
    if (defect === "callback") member("onValueChange").type = "(value: number) => void";
    if (defect === "arms") channel.valueType = "string | number[]";
    expect(() => buildComponentIR(fixture)).toThrow(/CHANNEL_CARDINALITY/);
  });

  it("checks literal modes while admitting dynamic, defaulted and uncontrolled consumers", () => {
    const shape = buildComponentIR(source()).behavior.normalizedChannels[0]!.cardinality!;
    const mode = [shape.single, shape.multiple].map(value => JSON.stringify(value)).join(" | ");
    const value = channelValueType(shape, "M");
    const file = resolve(__dirname, "channel-consumer.ts");
    const code = `
      type Mode = ${mode};
      type Value<M extends Mode> = ${value};
      declare function use<M extends Mode = ${JSON.stringify(shape.defaultMode)}>(props: {
        ${shape.prop}?: M; value?: Value<M>; defaultValue?: Value<M>;
        onValueChange?: (next: Value<M>) => void;
      }): void;
      declare const dynamic: Mode;
      declare const either: string | string[];
      use({});
      use({defaultValue: "a"});
      use({type: "single", value: "a", onValueChange: v => v.toUpperCase()});
      use({type: "multiple", defaultValue: ["a"], onValueChange: v => v.push("b")});
      use({type: dynamic, value: either});
      use({value: ["a"]}); // invalid
      use({type: "single", defaultValue: ["b"]}); // invalid
      use({type: "multiple", value: "b"}); // invalid
      use({type: "multiple", onValueChange: (v: string) => v.toUpperCase()}); // invalid
    `;
    const options: ts.CompilerOptions = { strict: true, noEmit: true, types: [], skipLibCheck: true, lib: ["lib.es5.d.ts"] };
    const host = ts.createCompilerHost(options);
    const read = host.readFile.bind(host);
    host.readFile = path => path === file ? code : read(path);
    const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([file], options, host));
    expect(diagnostics.map(d => [d.file?.fileName, d.file?.getLineAndCharacterOfPosition(d.start!).line, d.code]))
      .toEqual(code.split("\n").flatMap((line, i) => line.includes("// invalid") ? [[file, i, 2322]] : []));
  });
});
