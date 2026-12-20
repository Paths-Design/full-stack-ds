// @generated:start imports
import type { StyleProp, ViewStyle } from "react-native";
import { TextInput, View } from "react-native";
import { type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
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

  const segmentFields = useRef(new Map<number, TextInput>());
  const [segmentRequest, setSegmentRequest] = useState<{ next: string; focus: number } | null>(null);
  useLayoutEffect(() => {
    if (!segmentRequest) return;
    setSegmentRequest(null);
    if (value !== segmentRequest.next) return;
    segmentFields.current.get(segmentRequest.focus)?.focus();
  }, [segmentRequest, value]);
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
            <TextInput
              key={index}
              style={styles.field}
              editable={!(disabled || Boolean(readOnly))}
              accessibilityLabel={fieldLabel}
              readOnly={Boolean(readOnly)}
              ref={field => { if (field) segmentFields.current.set(index, field); else segmentFields.current.delete(index); }}
              value={value.charAt(index).trim()}
              selectTextOnFocus
              onKeyPress={({ nativeEvent: { key } }) => {
                if (disabled) return;
                if (key === "ArrowLeft" || (key === "Backspace" && !(Boolean(readOnly)) && !value.charAt(index).trim())) segmentFields.current.get(index - 1)?.focus();
                if (key === "ArrowRight") segmentFields.current.get(index + 1)?.focus();
              }}
              onChangeText={text => {
                if (disabled || Boolean(readOnly)) return;
                const next = (value.padEnd(index, " ").slice(0, index) + (text.slice(-1) || " ") + value.slice(index + 1)).trimEnd();
                setSegmentRequest({ next, focus: index + (text ? 1 : -1) });
                if (next !== value) setValueValue(next);
              }}
              accessibilityState={{ disabled: disabled }}
            />
          ))}
      </View>
    </View>
  );
}
// @generated:end
