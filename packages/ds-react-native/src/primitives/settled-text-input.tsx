import { type ComponentRef, forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { findNodeHandle, Platform, requireNativeComponent, TextInput, UIManager, type NativeSyntheticEvent, type TextInputProps } from "react-native";

type InputHandle = Pick<TextInput, "focus">;
type SettledEvent = NativeSyntheticEvent<{ target: number; text: string; eventCount: number }>;
type NativeProps = TextInputProps & {
  text: string;
  mostRecentEventCount: number;
  onSettledText: (event: SettledEvent) => void;
};
let NativeInput: ReturnType<typeof requireNativeComponent<NativeProps>> | undefined;

/** Android input that delivers text after native composition completes.
 * The iOS realization retains TextInput behavior and requires separate qualification.
 */
export const SettledTextInput = forwardRef<InputHandle, TextInputProps>(function SettledTextInput(props, ref) {
  if (Platform.OS !== "android") return <StandardInput {...props} ref={ref} />;
  return <AndroidSettledInput {...props} ref={ref} />;
});

const StandardInput = forwardRef<InputHandle, TextInputProps>(function StandardInput(props, ref) {
  const field = useRef<TextInput>(null);
  useImperativeHandle(ref, () => ({ focus: () => field.current?.focus() }), []);
  return <TextInput {...props} ref={field} />;
});

const AndroidSettledInput = forwardRef<InputHandle, TextInputProps>(function AndroidSettledInput(
  { value, defaultValue, onChangeText, onChange, onKeyPress, inputMode, autoComplete,
    readOnly, editable, ...props }, ref,
) {
  NativeInput ??= requireNativeComponent<NativeProps>("FsdsSettledTextInput");
  const Input = NativeInput;
  const native = useRef<ComponentRef<typeof Input>>(null);
  const [local, setLocal] = useState(defaultValue ?? "");
  const [revision, setRevision] = useState(0);
  const eventCount = useRef(0);
  const text = value ?? local;
  const command = (name: string, args: unknown[] = []) => {
    const tag = findNodeHandle(native.current);
    if (tag !== null) UIManager.dispatchViewManagerCommand(tag, name, args);
  };
  useImperativeHandle(ref, () => ({
    focus: () => command("focus"),
  }));
  useLayoutEffect(() => {
    command("setTextAndSelection", [eventCount.current, text, -1, -1]);
  }, [text, revision]);
  const keyboardType = inputMode === "numeric" ? "numeric"
    : inputMode === "decimal" ? "decimal-pad"
    : inputMode === "tel" ? "phone-pad"
    : inputMode === "email" ? "email-address"
    : props.keyboardType;
  return <Input {...props} ref={native} text={text} mostRecentEventCount={eventCount.current}
    editable={readOnly === undefined ? editable : !readOnly}
    keyboardType={keyboardType} autoComplete={autoComplete === "one-time-code" ? "sms-otp" : autoComplete}
    onChange={undefined}
    onKeyPress={onKeyPress}
    onSettledText={event => {
      eventCount.current = event.nativeEvent.eventCount;
      if (value === undefined) setLocal(event.nativeEvent.text);
      // Rerender even when the controlled owner refuses the request.
      setRevision(current => current + 1);
      onChange?.(event);
      onChangeText?.(event.nativeEvent.text);
    }} />;
});
