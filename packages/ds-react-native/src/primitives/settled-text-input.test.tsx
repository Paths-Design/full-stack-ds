import { createRef } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { expect, it, vi } from "vitest";
import { SettledTextInput } from "./settled-text-input";

const android = vi.hoisted(() => ({ send: vi.fn(), register: vi.fn(() => "NativeInput") }));
vi.mock("react-native", () => ({
  Platform: { OS: "android" },
  TextInput: "StandardInput",
  requireNativeComponent: android.register,
  findNodeHandle: (node: { tag: number } | null) => node?.tag ?? null,
  UIManager: { dispatchViewManagerCommand: android.send },
}));

it("reconciles refused edits at the delivered event count and focuses without rewriting text", () => {
  const request = vi.fn();
  const ref = createRef<{ focus(): void }>();
  let renderer!: ReactTestRenderer;
  const field = (value: string) => (
    <SettledTextInput value={value} ref={ref} autoComplete="one-time-code" inputMode="numeric" onChangeText={request} />
  );
  act(() => {
    renderer = create(field("4"), { createNodeMock: () => ({ tag: 57 }) });
  });
  try {
    expect(android.register).toHaveBeenCalledWith("FsdsSettledTextInput");
    const native = renderer.root.find(node => String(node.type) === "NativeInput");
    expect(native.props).toMatchObject({ keyboardType: "numeric", autoComplete: "sms-otp", text: "4" });
    expect(native.props.onChangeText).toBeUndefined();
    expect(native.props.onChange).toBeUndefined();
    android.send.mockClear();
    act(() => native.props.onSettledText({ nativeEvent: { target: 57, text: "5", eventCount: 8 } }));
    expect(request.mock.calls).toEqual([["5"]]);
    expect(android.send.mock.calls).toEqual([[57, "setTextAndSelection", [8, "4", -1, -1]]]);
    act(() => renderer.update(field("5")));
    expect(android.send).toHaveBeenLastCalledWith(57, "setTextAndSelection", [8, "5", -1, -1]);
    act(() => renderer.update(field("")));
    expect(android.send).toHaveBeenLastCalledWith(57, "setTextAndSelection", [8, "", -1, -1]);
    android.send.mockClear();
    act(() => ref.current?.focus());
    expect(android.send.mock.calls).toEqual([[57, "focus", []]]);
    expect(request).toHaveBeenCalledTimes(1);
  } finally {
    act(() => renderer.unmount());
  }
});

it("binds iOS ownership, accessibility and focus to settled native edits only", async () => {
  const { Platform } = await import("react-native");
  const before = Platform.OS;
  const ref = createRef<{ focus(): void }>();
  const request = vi.fn();
  let renderer: ReactTestRenderer | undefined;
  const field = (value: string) => (
    <SettledTextInput ref={ref} value={value} inputMode="numeric" autoComplete="one-time-code"
      accessibilityLabel="Code character" onChangeText={request} />
  );
  try {
    Platform.OS = "ios";
    act(() => { renderer = create(field("4")); });
    expect(android.register).toHaveBeenCalledWith("FsdsIOSInput");
    const native = renderer!.root.find(node => String(node.type) === "NativeInput");
    expect(native.props).toMatchObject({
      owner: { text: "4", eventCount: 0 }, fieldLabel: "Code character",
      numeric: true, oneTimeCode: true, focusRequest: 0,
    });
    expect(native.props.onChange).toBeUndefined();
    expect(native.props.onChangeText).toBeUndefined();
    act(() => native.props.onSettledText({ nativeEvent: { text: "5", eventCount: 1 } }));
    expect(request.mock.calls).toEqual([["5"]]);
    expect(native.props.owner).toEqual({ text: "4", eventCount: 1 });
    act(() => renderer!.update(field("5")));
    expect(native.props.owner).toEqual({ text: "5", eventCount: 1 });
    act(() => ref.current?.focus());
    expect(native.props.focusRequest).toBe(1);
    act(() => renderer!.update(field("")));
    expect(native.props.owner).toEqual({ text: "", eventCount: 1 });
    expect(request).toHaveBeenCalledTimes(1);
  } finally {
    act(() => renderer?.unmount());
    Platform.OS = before;
  }
});
