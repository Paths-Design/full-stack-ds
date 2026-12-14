import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { corpusIR } from "../corpus-fixtures.js";
import { createAngularEmitter } from "./factory.js";
import { generateAngularBarrel } from "./barrel.js";

describe("Angular public compound exports", () => {
  it("exports separately emitted Tabs parts from their own modules", () => {
    const root = mkdtempSync(path.join(tmpdir(), "fsds-angular-barrel-"));
    try {
      const options = { componentsRoot: root, contractsRoot: "/unused" };
      const files = createAngularEmitter().emitComponent(corpusIR("Tabs"), options);
      for (const file of files) {
        const output = path.join(root, file.relativePath);
        mkdirSync(path.dirname(output), { recursive: true });
        writeFileSync(output, file.contents);
      }
      writeFileSync(path.join(root, "Tabs", "ignored.test.ts"), "export class HiddenComponent {}\n");
      const barrel = generateAngularBarrel(["Tabs"], root);
      for (const part of ["TabsList", "TabsPanel", "TabsTab"]) {
        expect(barrel).toContain(`export { ${part}Component } from "./Tabs/${part}.component.js";`);
        expect(barrel).toContain(`export type * from "./Tabs/${part}.component.js";`);
      }
      expect(barrel).toContain('export { TabsComponent } from "./Tabs/Tabs.component.js";');
      expect(barrel).not.toContain("HiddenComponent");
      expect(barrel).toBe(generateAngularBarrel(["Tabs"], root));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
