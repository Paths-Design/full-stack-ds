// Hand-written behavioral companion to the generated NavList scaffold.
import { describe, expect, it } from "vitest";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { StyleSheet, Text } from "react-native";
import { NavList } from "../NavList";

function mountNavList(props: Record<string, unknown> = {}) {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = TestRenderer.create(<NavList testID="subject" {...props} />);
  });
  return renderer!;
}

const host = (r: ReactTestRenderer) =>
  r.root.findAllByProps({ testID: "subject" }).at(-1)!;

describe("NavList — behavioral surfaces", () => {
  it("renders with a root style entry", () => {
    expect(host(mountNavList()).props.style).toBeTruthy();
  });

  it("accepts orientation and ariaLabel props", () => {
    const renderer = mountNavList({ orientation: "vertical", ariaLabel: "Nav" });
    expect(host(renderer).props.testID).toBe("subject");
  });

  it("updates orientation on the inner list while keeping the root layout", () => {
    const content = <><Text>الأول</Text><Text>日本語</Text></>;
    const renderer = mountNavList({ children: content });
    const list = () => host(renderer).children.find(child => typeof child !== "string")!;
    const rootDirection = StyleSheet.flatten(host(renderer).props.style)?.flexDirection;
    const direction = () => StyleSheet.flatten(list().props.style)?.flexDirection ?? "column";
    expect(direction()).toBe("column");
    act(() => renderer.update(<NavList testID="subject" orientation="horizontal">{content}</NavList>));
    expect(direction()).toBe("row");
    expect(StyleSheet.flatten(host(renderer).props.style)?.flexDirection).toBe(rootDirection);
    act(() => renderer.update(<NavList testID="subject" orientation="vertical">{content}</NavList>));
    expect(direction()).toBe("column");
    act(() => renderer.update(<NavList testID="subject">{content}</NavList>));
    expect(direction()).toBe("column");
    act(() => renderer.unmount());
  });
});
