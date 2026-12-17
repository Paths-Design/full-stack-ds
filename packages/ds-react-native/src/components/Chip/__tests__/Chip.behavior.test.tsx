// Hand-written behavioral companion to the generated Chip scaffold.
import { describe, expect, it } from "vitest";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Chip } from "../Chip";

function mountChip(props: Record<string, unknown> = {}) {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = TestRenderer.create(<Chip testID="subject" dismissLabel="إغلاق" {...props} />);
  });
  return renderer!;
}

const host = (r: ReactTestRenderer) =>
  r.root.findAllByProps({ testID: "subject" }).at(-1)!;

describe("Chip — behavioral surfaces", () => {
  it("renders string children", () => {
    const renderer = mountChip({ children: "Filter" });
    expect(host(renderer).findAllByType("Text" as never).length).toBeGreaterThan(0);
  });

  it("keeps the action hint distinct from both accessible names", () => {
    const renderer = mountChip({ title: "تعديل", ariaLabel: "موضوع", dismissible: true, children: "موضوع" });
    const controls = () => host(renderer).findAllByType("Pressable" as never);
    expect(controls()).toHaveLength(2);
    expect(controls()[0].props.accessibilityLabel).toBe("موضوع");
    expect(controls()[0].props.accessibilityHint).toBe("تعديل");
    expect(controls()[1].props.accessibilityLabel).toBe("إغلاق");
    expect(controls()[1].props.accessibilityHint).toBeUndefined();
    act(() => renderer.update(<Chip testID="subject" title="編集" dismissible dismissLabel="削除">件名</Chip>));
    expect(controls()[0].props.accessibilityHint).toBe("編集");
    expect(controls()[1].props.accessibilityLabel).toBe("削除");
    expect(controls()[1].props.accessibilityHint).toBeUndefined();
    act(() => renderer.unmount());
  });

  it("layers variant and size style entries", () => {
    const plain = host(mountChip({ children: "x" }));
    const full = host(mountChip({ variant: "selected", size: "large", children: "x" }));
    expect(full.props.style).not.toEqual(plain.props.style);
  });
});
