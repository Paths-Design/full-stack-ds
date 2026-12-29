// Hand-written behavioral companion to the generated Progress scaffold.
import { describe, expect, it } from "vitest";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { Progress, type ProgressProps } from "../Progress";

function mountProgress(props: Omit<ProgressProps, "label"> = {}) {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = TestRenderer.create(<Progress testID="subject" label="تقدم التحميل" {...props} />);
  });
  return renderer!;
}

describe("Progress — behavioral surfaces", () => {
  it("carries the progressbar role and a non-accessible track", () => {
    const renderer = mountProgress({ value: 40 });
    const subject = renderer.root.findAllByProps({ testID: "subject" }).at(-1)!;
    expect(subject.props.accessibilityRole).toBe("progressbar");
    expect(subject.props.accessibilityLabel).toBe("تقدم التحميل");
    expect(subject.findAllByProps({ accessible: false }).length).toBeGreaterThan(0);
  });

  it("clamps the fill width into the 0-100 range", () => {
    const low = mountProgress({ value: -5 }).root;
    const high = mountProgress({ value: 250 }).root;
    const lowFill = low
      .findAll((n) => typeof n.props.style?.[1]?.width === "string")
      .at(-1)!;
    const highFill = high
      .findAll((n) => typeof n.props.style?.[1]?.width === "string")
      .at(-1)!;
    expect(lowFill.props.style[1].width).toBe("0%");
    expect(highFill.props.style[1].width).toBe("100%");
  });

  it("renders only the requested formatted value and keeps numeric zero", () => {
    const calls: number[][] = [];
    const formatValue = (value: number, maximum: number) => {
      calls.push([value, maximum]);
      return `قيمة ${value} من ${maximum}`;
    };
    function texts(props: Omit<ProgressProps, "label">) {
      return mountProgress(props).root
        .findAllByProps({ testID: "subject" }).at(-1)!
        .findAllByType("Text" as never).map(node => node.children.join(""));
    }
    expect(texts({ value: 40, formatValue })).toEqual([]);
    expect(texts({ showValue: true, formatValue }).join("")).toBe("");
    expect(calls).toEqual([]);
    expect(texts({ value: 0, showValue: true, formatValue })).toEqual(["قيمة 0 من 100"]);
    expect(texts({ value: 40, showValue: true, formatValue })).toEqual(["قيمة 40 من 100"]);
    expect(calls).toEqual([[0, 100], [40, 100]]);
    expect(texts({ value: 40, showValue: true })).toEqual(["40"]);
  });
});
