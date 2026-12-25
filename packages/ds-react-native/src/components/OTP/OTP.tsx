// @generated:start imports
import type { StyleProp, TextInput, ViewStyle } from "react-native";
import { Platform, View } from "react-native";
import { type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SettledTextInput } from "../../primitives/settled-text-input";
import { useFsdsTheme } from "../../tokens";
import { createOTPStyles } from "./OTP.styles";
// @generated:end

// @generated:start types
export type OTPMode = "numeric" | "alphanumeric";
// @generated:end

// @generated:start props
export interface OTPProps {
  length?: number;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  mode?: OTPMode;
  disabled?: boolean;
  readOnly?: boolean;
  label: string;
  fieldLabel: string;
  ariaDescribedby?: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityLabelledBy?: string | string[];
}
// @generated:end

// @generated:start component
export function OTP({
  length = 6,
  value: controlledValue,
  onComplete,
  mode = "numeric",
  disabled,
  readOnly,
  label,
  fieldLabel,
  defaultValue = "",
  onChange,
  style,
  testID,
  accessibilityLabel,
  accessibilityLabelledBy,
}: OTPProps) {
  const fsdsTheme = useFsdsTheme();
  const styles = useMemo(() => createOTPStyles(fsdsTheme), [fsdsTheme]);
  const [uncontrolledValue, setUncontrolledValue] = useState<string>((defaultValue ?? "") as string);
  const value = controlledValue !== undefined ? controlledValue : uncontrolledValue;
  const setValueValue = useCallback((next: string) => {
    if (controlledValue === undefined) setUncontrolledValue(next);
    onChange?.(next);
  }, [controlledValue, onChange]);

  const segmentPattern = useMemo(() => mode === "alphanumeric" ? /^[\p{L}\p{Nd}]+$/u : /^\p{Nd}+$/u, [mode]);
  const segmentFields = useRef(new Map<number, Pick<TextInput, 'focus'>>());
  const activeSegment = useRef<number | null>(null);
  // iOS may deliver additional keys to the old field before native focus catches up.
  // Several key presses can precede one native change while focus is moving.
  const typedKey = useRef<{ index: number; keys: string } | null>(null);
  const typing = useRef<{ next: string; cursor: number; targets: number[]; length: number; mode: string } | null>(null);
  const [segmentRequest, setSegmentRequest] = useState<{ next: string; focus: number; origin: number; sender: number; previous: string; length?: number; mode?: string } | null>(null);
  useLayoutEffect(() => {
    if (typing.current && (typing.current.next !== value || typing.current.length !== length || typing.current.mode !== mode)) typing.current = null;
    if (!segmentRequest) return;
    const samePolicy = segmentRequest.length === length && segmentRequest.mode === mode;
    // Retain an unconfirmed edit only while its originating field owns focus.
    if (samePolicy && segmentRequest.previous !== segmentRequest.next && value === segmentRequest.previous && (activeSegment.current === segmentRequest.origin || activeSegment.current === segmentRequest.sender)) return;
    setSegmentRequest(null);
    if (!samePolicy) return;
    if (value !== segmentRequest.next) return;
    // Requests can commit before an earlier native focus event is delivered.
    if (typing.current) typing.current.targets.push(segmentRequest.focus);
    segmentFields.current.get(segmentRequest.focus)?.focus();
  }, [segmentRequest, value, length, mode]);
  // A parent may validate asynchronously. Only a committed change can confirm an edit.
  const pendingCompletion = useRef<{ previous: string; next: string; length: number; mode: string } | null>(null);
  useLayoutEffect(() => {
    const edit = pendingCompletion.current;
    if (!edit) return;
    if (length !== edit.length || mode !== edit.mode) {
      pendingCompletion.current = null;
      return;
    }
    if (value === edit.previous) return;
    pendingCompletion.current = null;
    if (value === edit.next) onComplete?.(value);
  }, [value, length, mode, onComplete]);
  return (
    <View
      testID={testID}
      style={[styles.root, style]}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityLabelledBy={accessibilityLabelledBy}
    >
      <View
        style={styles.group}
      >
        {Array.from({ length: Number(length ?? 0) }).map((_, index) => (
            <SettledTextInput
              key={index}
              style={styles.field}
              editable={!(disabled || Boolean(readOnly))}
              accessibilityLabel={fieldLabel}
              inputMode={mode === "alphanumeric" ? "text" : "numeric"}
              autoCorrect={false}
              autoCapitalize="none"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              ref={field => { if (field) segmentFields.current.set(index, field); else segmentFields.current.delete(index); }}
              value={value.charAt(index).trim()}
              selectTextOnFocus
              onFocus={() => {
                activeSegment.current = index;
                typedKey.current = null;
                const acknowledged = typing.current?.targets.indexOf(index) ?? -1;
                if (acknowledged < 0 || (typing.current && typing.current.cursor <= index)) typing.current = null;
                else typing.current?.targets.splice(0, acknowledged + 1);
                setSegmentRequest(edit => edit?.origin === index ? edit : null);
              }}
              onBlur={() => {
                if (activeSegment.current === index) activeSegment.current = null;
                if (typedKey.current?.index === index) typedKey.current = null;
                if (typing.current?.targets.length === 0) typing.current = null;
                setSegmentRequest(edit => edit?.origin === index ? null : edit);
              }}
              onKeyPress={({ nativeEvent: { key } }) => {
                if (disabled) return;
                const queued = typedKey.current?.index === index ? typedKey.current.keys : "";
                typedKey.current = Platform.OS === "ios" && !(readOnly) && key.length === 1 && segmentPattern.test(key)
                  ? { index: index, keys: (queued + key).slice(0, length + 1) } : null;
                if (!typedKey.current) typing.current = null;
                if (key === "ArrowLeft" || (key === "Backspace" && !(readOnly) && !value.charAt(index).trim())) segmentFields.current.get(index - 1)?.focus();
                if (key === "ArrowRight") segmentFields.current.get(index + 1)?.focus();
              }}
              onChangeText={text => {
                if (disabled || readOnly) return;
                if (controlledValue !== undefined && !onChange) return;
                const pressed = typedKey.current;
                typedKey.current = null;
                const keys = pressed?.index === index && activeSegment.current === index ? pressed.keys : "";
                const burst = keys && text.includes(keys.slice(-1)) ? typing.current : null;
                typing.current = null;
                const start = burst?.cursor ?? index;
                const previous = burst?.next ?? value;
                const payload = burst ? keys : text;
                if (text && (!segmentPattern.test(text) || payload.length > length - start || Array.from(text).length !== text.length)) return;
                const next = (previous.padEnd(start, " ").slice(0, start) + (payload || " ") + previous.slice(start + (payload.length || 1))).trimEnd();
                const focus = payload ? Math.min(start + payload.length, length - 1) : start - 1;
                if (keys && payload === keys && start + keys.length < length) {
                  typing.current = { next, cursor: start + keys.length, targets: burst?.targets ?? [], length: length, mode: mode };
                }
                setSegmentRequest({ next, focus, origin: burst?.targets[0] ?? index, sender: index, previous: value, length: length, mode: mode });
                if (next !== previous) {
                  pendingCompletion.current = next.length === length && segmentPattern.test(next)
                    ? { previous: value, next, length: length, mode: mode } : null;
                  // Preserve each requested change. Only the owner's committed value can complete.
                  let last = previous;
                  if (keys === payload) for (let size = 1; size < keys.length; size++) {
                    const prefix = next.slice(0, start + size) + previous.slice(start + size);
                    if (prefix !== last) setValueValue(prefix);
                    last = prefix;
                  }
                  if (next !== last) setValueValue(next);
                }
              }}
              accessibilityState={{ disabled: disabled ? true : undefined }}
            />
          ))}
      </View>
    </View>
  );
}
// @generated:end
