// @generated:start imports
import type { StyleProp, ViewStyle } from "react-native";
import { Pressable, View } from "react-native";
import { type ReactNode, useMemo, useState } from "react";
import { renderTextChildren } from "../../primitives/text-children";
import { useFsdsTheme } from "../../tokens";
import { createAccordionStyles } from "./Accordion.styles";
import { createCompoundContext } from "../../primitives/hooks";
import { Icon } from "../Icon/Icon";
// @generated:end

// @generated:start types
export type AccordionType = "single" | "multiple";
// @generated:end

// @generated:start props
export interface AccordionProps {
  type?: AccordionType;
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  collapsible?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityLabelledBy?: string | string[];
}
// @generated:end

// @generated:start component
const [Provider, useDisclosure] = createCompoundContext<{
  disabled: boolean;
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
}>("Accordion");

export function Accordion({
  value: controlled, defaultValue: initial, onValueChange: notify,
  type = "single", collapsible = false, disabled = false,
  children, style, testID, accessibilityLabel, accessibilityLabelledBy,
}: AccordionProps) {
  const theme = useFsdsTheme();
  const styles = useMemo(() => createAccordionStyles(theme), [theme]);
  const [local, setLocal] = useState<string | string[]>(initial ?? (type === "multiple" ? [] : ""));
  const current = controlled === undefined ? local : controlled;
  const isOpen = (key: string) => Array.isArray(current) ? current.includes(key) : current === key;
  function toggle(key: string) {
    if (disabled) return;
    let next: string | string[];
    if (type === "multiple") {
      const values = Array.isArray(current) ? current : [];
      next = values.includes(key) ? values.filter(value => value !== key) : [...values, key];
    } else {
      if (current === key && !collapsible) return;
      next = current === key ? "" : key;
    }
    if (controlled === undefined) setLocal(next);
    notify?.(next);
  }
  return (
    <Provider value={{ disabled, isOpen, toggle }}>
      <View style={[styles.root, style]} testID={testID} accessibilityLabel={accessibilityLabel} accessibilityLabelledBy={accessibilityLabelledBy}>
        {renderTextChildren(children)}
      </View>
    </Provider>
  );
}

export interface AccordionItemProps {
  children?: ReactNode;
  testID?: string;
}

export function AccordionItem({ children, testID }: AccordionItemProps) {
  useDisclosure();
  const theme = useFsdsTheme();
  const styles = useMemo(() => createAccordionStyles(theme), [theme]);
  return <View style={styles.item} testID={testID}>{renderTextChildren(children)}</View>;
}

export interface AccordionTriggerProps extends AccordionItemProps {
  value: string;
  accessibilityLabel?: string;
}

export function AccordionTrigger({ value, children, testID, accessibilityLabel }: AccordionTriggerProps) {
  const { disabled, isOpen, toggle } = useDisclosure();
  const theme = useFsdsTheme();
  const styles = useMemo(() => createAccordionStyles(theme), [theme]);
  return (
    <View style={styles.header}>
      <Pressable
        testID={testID}
        style={styles.trigger}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: isOpen(value), disabled }}
        disabled={disabled}
        onPress={() => toggle(value)}
      >
        {renderTextChildren(children)}
        <Icon
          name="chevron-down"
          size="sm"
        />
      </Pressable>
    </View>
  );
}

export interface AccordionContentProps extends AccordionItemProps {
  value: string;
}

export function AccordionContent({ value, children, testID }: AccordionContentProps) {
  const { isOpen } = useDisclosure();
  const hidden = !isOpen(value);
  const theme = useFsdsTheme();
  const styles = useMemo(() => createAccordionStyles(theme), [theme]);
  return (
    <View
      testID={testID}
      style={[styles.content, hidden && { display: "none" }]}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    >
      <View style={styles.contentInner}>{renderTextChildren(children)}</View>
    </View>
  );
}
// @generated:end
