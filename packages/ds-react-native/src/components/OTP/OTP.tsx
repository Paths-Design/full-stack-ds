// @generated:start imports
import type { StyleProp, TextInput, ViewStyle } from "react-native";
import { View } from "react-native";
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
  const [segmentRequest, setSegmentRequest] = useState<{ next: string; focus: number; origin: number; previous: string; length?: number; mode?: string } | null>(null);
  useLayoutEffect(() => {
    if (!segmentRequest) return;
    const samePolicy = segmentRequest.length === length && segmentRequest.mode === mode;
    // Retain an unconfirmed edit only while its originating field owns focus.
    if (samePolicy && segmentRequest.previous !== segmentRequest.next && value === segmentRequest.previous && activeSegment.current === segmentRequest.origin) return;
    setSegmentRequest(null);
    if (!samePolicy) return;
    if (value !== segmentRequest.next) return;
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
                setSegmentRequest(edit => edit?.origin === index ? edit : null);
              }}
              onBlur={() => {
                if (activeSegment.current === index) activeSegment.current = null;
                setSegmentRequest(edit => edit?.origin === index ? null : edit);
              }}
              onKeyPress={({ nativeEvent: { key } }) => {
                if (disabled) return;
                if (key === "ArrowLeft" || (key === "Backspace" && !(readOnly) && !value.charAt(index).trim())) segmentFields.current.get(index - 1)?.focus();
                if (key === "ArrowRight") segmentFields.current.get(index + 1)?.focus();
              }}
              onChangeText={text => {
                if (disabled || readOnly) return;
                if (controlledValue !== undefined && !onChange) return;
                if (text && (!segmentPattern.test(text) || text.length > length - index || Array.from(text).length !== text.length)) return;
                const payload = text;
                const next = (value.padEnd(index, " ").slice(0, index) + (payload || " ") + value.slice(index + (payload.length || 1))).trimEnd();
                const focus = payload ? Math.min(index + payload.length, length - 1) : index - 1;
                setSegmentRequest({ next, focus, origin: index, previous: value, length: length, mode: mode });
                if (next !== value) {
                  pendingCompletion.current = next.length === length && segmentPattern.test(next)
                    ? { previous: value, next, length: length, mode: mode } : null;
                  setValueValue(next);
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
