import { describe, expect, it } from "vitest";
import { buildComponentIR } from "./ir.js";
import { loadCorpusContract } from "./frameworks/corpus-fixtures.js";
import { generateReactHookSource } from "./frameworks/react/hook-source.js";
import { generateVueHookSource } from "./frameworks/vue/hook-source.js";
import { generateSvelteHookSource } from "./frameworks/svelte/hook-source.js";
import { generateAngularHookSource } from "./frameworks/angular/hook-source.js";
import { generateLitHookSource } from "./frameworks/lit/hook-source.js";

describe("radio option identity", () => {
  it.each([generateReactHookSource, generateVueHookSource, generateSvelteHookSource,
    generateAngularHookSource, generateLitHookSource])("%s distinguishes absent selection from an empty option", emit => {
    const ir = buildComponentIR(loadCorpusContract("RadioGroup"));
    ir.name = "ChoiceCollection";
    const source = emit(ir)!;
    expect(source).toMatch(/(?:ControllableState|ControllableStateController)<string \| undefined>/);
    expect(source).not.toContain('?? ""');
    expect(source).toMatch(/(?:setSelection: \(next: string\)|setSelection\((?:value|next): string\))/);
    expect(source).toContain("next !== undefined");
    expect(source).not.toContain("(value: string | undefined) => void");
    const text = emit(buildComponentIR(loadCorpusContract("Input")))!;
    expect(text).toContain('?? ""');
  });
});
