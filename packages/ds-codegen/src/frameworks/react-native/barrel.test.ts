import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { generateReactNativeBarrel } from "./barrel.js";

describe("native public compound components", () => {
  it("exposes the controls consumers need without leaking context and presentation helpers", () => {
    const root = resolve("packages/ds-react-native/src/components");
    const source = generateReactNativeBarrel(["Tabs", "CodeBlock", "Accordion"], root);
    expect(source).toContain('export { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "./Accordion/Accordion";');
    expect(source).toContain('export { Tabs, TabsList, TabsTab, TabsPanel } from "./Tabs/Tabs";');
    expect(source).toContain('export { CodeBlock } from "./CodeBlock/CodeBlock";');
    expect(source).not.toMatch(/useTabsContext|CodeBlockLine|CodeBlockToken/);
  });
});
