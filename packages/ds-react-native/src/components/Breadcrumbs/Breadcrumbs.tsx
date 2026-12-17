// @generated:start imports
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import { type ReactNode, useMemo } from "react";
import { renderSeparatedChildren } from "../../primitives/text-children";
import { useFsdsTheme } from "../../tokens";
import { createBreadcrumbsStyles } from "./Breadcrumbs.styles";
// @generated:end

// @generated:start types

// @generated:end

// @generated:start props
export interface BreadcrumbsProps {
  ariaLabel: string;
  separator?: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityLabelledBy?: string | string[];
}
// @generated:end

// @generated:start component
export function Breadcrumbs({
  ariaLabel,
  separator = "/",
  children,
  style,
  testID,
  accessibilityLabel,
  accessibilityLabelledBy,
}: BreadcrumbsProps) {
  const fsdsTheme = useFsdsTheme();
  const styles = useMemo(() => createBreadcrumbsStyles(fsdsTheme), [fsdsTheme]);
  return (
    <View
      testID={testID}
      style={[styles.root, style]}
      accessibilityLabel={accessibilityLabel ?? ariaLabel}
      accessibilityLabelledBy={accessibilityLabelledBy}
    >
      <View
        style={styles.list}
      >
        {renderSeparatedChildren(children, separator, { style: styles.rootText })}
      </View>
    </View>
  );
}
// @generated:end
