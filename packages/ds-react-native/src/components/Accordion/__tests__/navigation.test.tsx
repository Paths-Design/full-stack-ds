import { create, act, type ReactTestRenderer } from "react-test-renderer";
import { expect, it, vi } from "vitest";

vi.mock("react-native", async importOriginal => ({
  ...await importOriginal<typeof import("react-native")>(),
  Platform: { OS: "android" },
  requireNativeComponent: (name: string) => name,
}));

import { Accordion, AccordionTrigger } from "../Accordion";

it("keeps Android navigation on the mounted disclosure headings and excludes disabled buttons", () => {
  let tree!: ReactTestRenderer;
  const app = (disabled: boolean) => (
    <Accordion disabled={disabled}>
      <AccordionTrigger value="a">First</AccordionTrigger>
      <AccordionTrigger value="b">Second</AccordionTrigger>
    </Accordion>
  );
  act(() => { tree = create(app(false)); });
  for (const disabled of [false, true]) {
    if (disabled) act(() => { tree.update(app(true)); });
    const group = tree.root.find(node => String(node.type) === "FsdsDisclosureGroup");
    const headings = group.findAll(node => String(node.type) === "FsdsDisclosureHeading");
    expect(headings).toHaveLength(2);
    for (const heading of headings) {
      const button = heading.find(node => String(node.type) === "Pressable");
      expect(button.props.focusable).toBe(!disabled);
      expect(button.props.disabled).toBe(disabled);
    }
  }
  act(() => tree.unmount());
});
