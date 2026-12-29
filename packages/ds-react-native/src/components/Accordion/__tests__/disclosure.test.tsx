import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { describe, expect, it } from "vitest";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent, type AccordionProps } from "../Accordion";

function mount(initial: AccordionProps) {
  const events: (string | string[])[] = [];
  let tree!: ReactTestRenderer;
  function render(props: AccordionProps, items = ["a", "b"]) {
    const app = (
      <Accordion {...props} onValueChange={next => events.push(next)}>
        {items.map(value => (
          <AccordionItem key={value}>
            <AccordionTrigger testID={value} value={value}>{value}</AccordionTrigger>
            <AccordionContent testID={value + "-panel"} value={value}>{value + " content"}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    );
    act(() => {
      if (tree) tree.update(app);
      else tree = create(app);
    });
  }
  render(initial);
  function trigger(id: string) {
    const match = tree.root.find(node => String(node.type) === "Pressable" && node.props.testID === id);
    return match.props;
  }
  function check(id: string, expanded: boolean, disabled = false) {
    expect(trigger(id).accessibilityRole).toBe("button");
    expect(trigger(id).accessibilityState).toMatchObject({ expanded, disabled });
    expect(trigger(id).disabled).toBe(disabled);
    const panels = tree.root.findAll(node => String(node.type) === "View" && node.props.testID === id + "-panel");
    expect(panels).toHaveLength(1);
    const panel = panels[0]!.props;
    expect(panel.accessibilityElementsHidden).toBe(!expanded);
    expect(panel.importantForAccessibility).toBe(expanded ? "auto" : "no-hide-descendants");
    expect(Object.assign({}, ...panel.style).display).toBe(expanded ? undefined : "none");
    const labels = tree.root.findAll(node => String(node.type) === "Text" && node.props.children === id);
    expect(labels).toHaveLength(1);
  }
  return { events, render, check, press(id: string) { act(() => { trigger(id).onPress(); }); } };
}

describe("native disclosure", () => {
  it("selects a single panel and only collapses it when allowed", () => {
    const s = mount({ defaultValue: "a" });
    s.check("a", true);
    s.check("b", false);
    s.press("b");
    s.check("a", false);
    s.check("b", true);
    s.press("b");
    s.check("b", true);
    s.render({ collapsible: true });
    s.press("b");
    s.check("b", false);
    expect(s.events).toEqual(["b", ""]);
  });

  it("retains ordered multiple selection across reordering without mutating the default", () => {
    const seed = ["b"];
    const s = mount({ type: "multiple", defaultValue: seed });
    s.press("a");
    s.render({ type: "multiple" }, ["b", "a"]);
    s.check("a", true);
    s.check("b", true);
    s.press("b");
    s.check("a", true);
    s.check("b", false);
    expect(s.events).toEqual([["b", "a"], ["a"]]);
    expect(seed).toEqual(["b"]);
  });

  it("keeps refused edits closed and guards disabled presses even when invoked directly", () => {
    const s = mount({ value: "" });
    s.press("a");
    s.check("a", false);
    s.render({ value: "a", disabled: true });
    s.check("a", true, true);
    s.press("b");
    s.check("b", false, true);
    s.render({ value: "b" });
    s.check("a", false);
    s.check("b", true);
    expect(s.events).toEqual(["a"]);
  });
});
