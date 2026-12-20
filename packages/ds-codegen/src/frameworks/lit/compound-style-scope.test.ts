import { describe, expect, it } from "vitest";
import type { ComponentContract } from "../../contract.js";
import { buildComponentIR } from "../../ir.js";
import { generateLitComponentSource } from "./component-source.js";
import tabs from "../../../../ds-contracts/components/Tabs/Tabs.contract.json" with { type: "json" };

describe("shadow-local group style scope", () => {
  it("shares the live modifier recipe with a renamed list without duplicating the root box", () => {
    const ir = buildComponentIR(tabs as unknown as ComponentContract);
    ir.name = "Sections";
    ir.classRecipe.base = "sections";
    const source = generateLitComponentSource(ir);
    const list = source.split("export class SectionsListElement")[1]?.split("customElements.define")[0];
    expect(list).toContain('class="sections__list"');
    expect(list).toContain('style="display: contents"');
    expect(list).toContain("this._ctx.value.rootModifierClasses");
    expect(source).toContain("rootModifierClasses: Object.entries(this._rootClasses)");
    expect(source).toContain('key !== "sections"');
    expect(source).toContain("classMap(this._rootClasses)");
    expect(source).not.toContain('class="tabs__list"');
  });
});
