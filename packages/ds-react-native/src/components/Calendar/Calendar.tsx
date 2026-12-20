// @generated:start imports
import type { StyleProp, ViewStyle } from "react-native";
import { Pressable, Text as RNText, View } from "react-native";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { useDateGrid } from "../../primitives/hooks/useDateGrid";
import { useFsdsTheme } from "../../tokens";
import { createCalendarStyles } from "./Calendar.styles";
// @generated:end

// @generated:start types
export type CalendarMode = "single" | "range";
// @generated:end

// @generated:start props
export interface CalendarProps {
  caption?: string;
  ariaLabel?: string;
  ariaLabelledby?: string;
  month?: Date;
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  name?: string;
  value?: Date | Date[] | null;
  defaultValue?: Date | Date[] | null;
  onChange?: (value: Date | Date[] | null) => void;
  mode?: CalendarMode;
  disabled?: boolean;
  minDate?: Date;
  maxDate?: Date;
  locale?: string;
  shouldCloseOnSelect?: boolean;
  previousMonthLabel: string;
  nextMonthLabel: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityLabelledBy?: string | string[];
}
// @generated:end

// @generated:start component
export function Calendar({
  caption,
  ariaLabel,
  ariaLabelledby,
  month: controlledMonth,
  value: controlledValue,
  mode = "single",
  disabled,
  minDate,
  maxDate,
  locale,
  previousMonthLabel,
  nextMonthLabel,
  defaultValue = undefined,
  onChange,
  defaultMonth = undefined,
  onMonthChange,
  style,
  testID,
  accessibilityLabel,
  accessibilityLabelledBy,
}: CalendarProps) {
  const fsdsTheme = useFsdsTheme();
  const styles = useMemo(() => createCalendarStyles(fsdsTheme), [fsdsTheme]);
  const [uncontrolledValue, setUncontrolledValue] = useState<Date | Date[] | null>((defaultValue ?? undefined) as Date | Date[] | null);
  const value = controlledValue !== undefined ? controlledValue : uncontrolledValue;
  const setValueValue = useCallback((next: Date | Date[] | null) => {
    if (controlledValue === undefined) setUncontrolledValue(next);
    onChange?.(next);
  }, [controlledValue, onChange]);

  const [uncontrolledMonth, setUncontrolledMonth] = useState<Date>((defaultMonth ?? undefined) as Date);
  const month = controlledMonth !== undefined ? controlledMonth : uncontrolledMonth;
  const setMonthValue = useCallback((next: Date) => {
    if (controlledMonth === undefined) setUncontrolledMonth(next);
    onMonthChange?.(next);
  }, [controlledMonth, onMonthChange]);

  const dateGrid = useDateGrid({ value: value, month: month, mode: mode, locale: locale, minDate: minDate, maxDate: maxDate, disabled: disabled, caption: caption, onValueChange: setValueValue, onMonthChange: setMonthValue });
  return (
    <View
      testID={testID}
      style={[styles.root, style]}
      accessibilityLabel={accessibilityLabel ?? ariaLabel}
      accessibilityLabelledBy={accessibilityLabelledBy ?? ariaLabelledby}
    >
      <View
        style={styles.header}
      >
        <Pressable
          style={styles.nav}
          accessibilityLabel={previousMonthLabel}
          disabled={String(dateGrid.state.previousDisabled) === "true"}
          onPress={dateGrid.previous}
          accessibilityRole="button"
          accessibilityState={{ disabled: String(dateGrid.state.previousDisabled) === "true" }}
        >
          <View
            accessible={false}
          >
            <RNText style={styles.rootText}>{"‹"}</RNText>
          </View>
        </Pressable>
        <View
          style={styles.caption}
          accessibilityLiveRegion="polite"
        >
          <RNText style={styles.rootText}>{dateGrid.state.caption}</RNText>
        </View>
        <Pressable
          style={styles.nav}
          accessibilityLabel={nextMonthLabel}
          disabled={String(dateGrid.state.nextDisabled) === "true"}
          onPress={dateGrid.next}
          accessibilityRole="button"
          accessibilityState={{ disabled: String(dateGrid.state.nextDisabled) === "true" }}
        >
          <View
            accessible={false}
          >
            <RNText style={styles.rootText}>{"›"}</RNText>
          </View>
        </Pressable>
      </View>
      <View
        style={styles.grid}
        accessibilityLabel={dateGrid.state.caption}
      >
        <View
        >
          <View
          >
            {(dateGrid.state.weekdays ?? []).map((item, index) => (
                <View
                  key={index}
                  style={styles.weekday}
                  accessibilityLabel={item.long}
                >
                  <View
                  >
                    <RNText style={styles.rootText}>{item.short}</RNText>
                  </View>
                </View>
              ))}
          </View>
        </View>
        <View
        >
          {(dateGrid.state.weeks ?? []).map((week, row) => (
              <View
                key={row}
              >
                {(week.days ?? []).map((day, column) => (
                    <Pressable
                      key={column}
                      style={[styles.day, day.selected ? styles.day_state_selected : undefined]}
                      accessibilityLabel={day.fullLabel}
                      disabled={String(day.disabled) === "true"}
                      onPress={() => dateGrid.select(day)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: String(day.selected) === "true", disabled: String(day.disabled) === "true" }}
                    >
                      <View
                      >
                        <RNText style={styles.rootText}>{day.label}</RNText>
                      </View>
                    </Pressable>
                  ))}
              </View>
            ))}
        </View>
      </View>
    </View>
  );
}
// @generated:end
